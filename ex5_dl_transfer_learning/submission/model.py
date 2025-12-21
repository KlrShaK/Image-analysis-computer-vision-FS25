import torch
from torch import nn
import torch.nn.functional as F


class SEBlock(nn.Module):
    """
    Squeeze-and-Excitation block with identity-preserving init.
    """
    def __init__(self, channels, reduction=16):
        super().__init__()
        reduced = max(channels // reduction, 4)
        self.avg_pool = nn.AdaptiveAvgPool2d(1)
        self.fc1 = nn.Conv2d(channels, reduced, kernel_size=1, bias=True)
        self.relu = nn.ReLU(inplace=True)
        self.fc2 = nn.Conv2d(reduced, channels, kernel_size=1, bias=True)
        nn.init.zeros_(self.fc2.weight)
        nn.init.zeros_(self.fc2.bias)

    def forward(self, x):
        scale = self.avg_pool(x)
        scale = self.fc1(scale)
        scale = self.relu(scale)
        scale = self.fc2(scale)
        scale = torch.sigmoid(scale) * 2.0
        return x * scale

class BasicBlock(nn.Module):
    """
    Standard ResNet block with two 3x3 convolutions and a shortcut connection.
    """
    expansion = 1

    def __init__(self, in_channels, channels, stride=1, use_se=False, se_reduction=16):
        super(BasicBlock, self).__init__()
        self.conv1 = nn.Conv2d(
            in_channels, channels, kernel_size=3, stride=stride, padding=1, bias=False)
        self.bn1 = nn.BatchNorm2d(channels)
        self.conv2 = nn.Conv2d(channels, channels, kernel_size=3,
                               stride=1, padding=1, bias=False)
        self.bn2 = nn.BatchNorm2d(channels)

        self.shortcut = nn.Sequential()
        if stride != 1 or in_channels != self.expansion*channels:
            self.shortcut = nn.Sequential(
                nn.Conv2d(in_channels, self.expansion*channels,
                          kernel_size=1, stride=stride, bias=False),
                nn.BatchNorm2d(self.expansion*channels)
            )
        self.se = SEBlock(channels, reduction=se_reduction) if use_se else None

    def forward(self, x):
        out = F.relu(self.bn1(self.conv1(x)))
        out = self.bn2(self.conv2(out))
        if self.se is not None:
            out = self.se(out)
        out += self.shortcut(x)
        out = F.relu(out)
        return out

class ResNet(nn.Module):
    """
    ResNet model by Kaiming He, Xiangyu Zhang, Shaoqing Ren, and Jian Sun
    https://arxiv.org/pdf/1512.03385.pdf
    """
    def __init__(
        self,
        block,
        num_blocks,
        num_classes=10,
        head_dropout=0.0,
        use_se=False,
        se_reduction=16,
        head_type="linear",
        head_hidden=256,
    ):
        super(ResNet, self).__init__()
        self.in_channels = 64
        self.head_dropout = head_dropout
        self.head_type = head_type

        self.conv1 = nn.Conv2d(3, 64, kernel_size=3,
                               stride=1, padding=1, bias=False)
        self.bn1 = nn.BatchNorm2d(64)
        self.layer1 = self._make_layer(block, 64, num_blocks[0], stride=1, use_se=use_se, se_reduction=se_reduction)
        self.layer2 = self._make_layer(block, 128, num_blocks[1], stride=2, use_se=use_se, se_reduction=se_reduction)
        self.layer3 = self._make_layer(block, 256, num_blocks[2], stride=2, use_se=use_se, se_reduction=se_reduction)
        self.layer4 = self._make_layer(block, 512, num_blocks[3], stride=2, use_se=use_se, se_reduction=se_reduction)
        self.dropout = nn.Dropout(p=head_dropout) if head_dropout and head_dropout > 0 else None
        if head_type == "linear":
            self.pre_logits = nn.Identity()
            self.linear = nn.Linear(512*block.expansion, num_classes)
        elif head_type == "mlp":
            self.pre_logits = nn.Sequential(
                nn.Linear(512*block.expansion, head_hidden),
                nn.BatchNorm1d(head_hidden),
                nn.ReLU(inplace=True),
                nn.Dropout(p=head_dropout if head_dropout and head_dropout > 0 else 0.0),
            )
            self.linear = nn.Linear(head_hidden, num_classes)
        else:
            raise ValueError(f"Unsupported head_type: {head_type}")

    def _make_layer(self, block, channels, num_blocks, stride, use_se=False, se_reduction=16):
        strides = [stride] + [1]*(num_blocks-1)
        layers = []
        for stride in strides:
            layers.append(block(self.in_channels, channels, stride, use_se=use_se, se_reduction=se_reduction))
            self.in_channels = channels * block.expansion
        return nn.Sequential(*layers)

    def forward(self, x):
        out = F.relu(self.bn1(self.conv1(x)))
        out = self.layer1(out)
        out = self.layer2(out)
        out = self.layer3(out)
        out = self.layer4(out)
        out = F.avg_pool2d(out, 4)
        out = out.view(out.size(0), -1)
        out = self.pre_logits(out)
        if self.dropout is not None:
            out = self.dropout(out)
        out = self.linear(out)
        return out

def generate_resnet(
    num_classes=10,
    num_blocks=2,
    head_dropout=0.0,
    use_se=False,
    se_reduction=16,
    head_type="linear",
    head_hidden=256,
):
    """
    Generate a ResNet model with 4 layers.
    """
    # if num_blocks is a single number, use the same number of blocks for all layers
    if isinstance(num_blocks, int):
        num_blocks = [num_blocks] * 4
    
    assert len(num_blocks) == 4, "num_blocks should have 4 elements."
    return ResNet(
        BasicBlock,
        num_blocks,
        num_classes=num_classes,
        head_dropout=head_dropout,
        use_se=use_se,
        se_reduction=se_reduction,
        head_type=head_type,
        head_hidden=head_hidden,
    )


def load_five_class_checkpoint(ckpt_path, num_blocks=2, head_dropout=0.0, device="cpu"):
    """
    Load the provided 5-class pretrained checkpoint into a matching model.
    """
    model5 = generate_resnet(num_classes=5, num_blocks=num_blocks, head_dropout=head_dropout)
    state = torch.load(ckpt_path, map_location=device)
    state_dict = state["model_state_dict"] if "model_state_dict" in state else state
    model5.load_state_dict(state_dict)
    return model5


def init_model_from_five_class(
    ckpt_path, map5to10=None, num_blocks=2, head_dropout=0.0, device="cpu"
):
    """
    Create a 10-class model and initialize weights from the 5-class checkpoint.
    If map5to10 is provided (array/list mapping 5-class indices to 10-class
    indices), copy the corresponding classifier weights as well.
    """
    model10 = generate_resnet(num_classes=10, num_blocks=num_blocks, head_dropout=head_dropout)
    pretrained5 = load_five_class_checkpoint(
        ckpt_path, num_blocks=num_blocks, head_dropout=head_dropout, device=device
    )

    # copy backbone weights
    model10_state = model10.state_dict()
    pretrained_state = pretrained5.state_dict()
    for name, param in pretrained_state.items():
        if name.startswith("linear."):
            continue
        if name in model10_state and model10_state[name].shape == param.shape:
            model10_state[name] = param

    # optionally seed classifier weights for overlapping classes
    if map5to10 is not None:
        weight10 = model10_state["linear.weight"]
        bias10 = model10_state["linear.bias"]
        weight5 = pretrained_state["linear.weight"]
        bias5 = pretrained_state["linear.bias"]
        for src_idx, tgt_idx in enumerate(map5to10):
            weight10[tgt_idx] = weight5[src_idx]
            bias10[tgt_idx] = bias5[src_idx]
        model10_state["linear.weight"] = weight10
        model10_state["linear.bias"] = bias10

    model10.load_state_dict(model10_state)
    return model10


def set_backbone_trainable(model, trainable):
    """
    Freeze or unfreeze the backbone (all layers except the final linear head).
    """
    for name, param in model.named_parameters():
        if name.startswith("linear"):
            param.requires_grad = True
        else:
            param.requires_grad = trainable


def _set_requires_grad(module, requires_grad):
    for param in module.parameters():
        param.requires_grad = requires_grad


def freeze_backbone(model: ResNet):
    for module in [model.conv1, model.bn1, model.layer1, model.layer2, model.layer3, model.layer4]:
        _set_requires_grad(module, False)
    _set_requires_grad(model.linear, True)


def unfreeze_from(model: ResNet, layer_name: str = "layer4"):
    ordered = ["conv1", "bn1", "layer1", "layer2", "layer3", "layer4"]
    allow_train = False
    for name in ordered:
        if layer_name is not None and name == layer_name:
            allow_train = True
        if allow_train:
            module = getattr(model, name, None)
            if module is not None:
                _set_requires_grad(module, True)
    _set_requires_grad(model.linear, True)


def load_backbone_weights(model: ResNet, ckpt_path: str, device: str = "cpu"):
    state = torch.load(ckpt_path, map_location=device)
    if isinstance(state, dict) and "state_dict" in state:
        state = state["state_dict"]
    filtered_state = {}
    for key, val in state.items():
        clean_key = key.replace("module.", "") if key.startswith("module.") else key
        if clean_key.startswith("linear"):
            continue
        filtered_state[clean_key] = val
    missing, unexpected = model.load_state_dict(filtered_state, strict=False)
    return missing, unexpected


def generate_resnet_transfer(
    num_classes: int = 10,
    num_blocks=2,
    ckpt_path: str = "./ckpt/resnet4five.pt",
    freeze_backbone_layers: bool = True,
    unfreeze_from_layer: str = "layer4",
    head_dropout: float = 0.25,
    use_se: bool = False,
    se_reduction: int = 16,
    head_type: str = "linear",
    head_hidden: int = 256,
    device: str = "cpu",
):
    model = generate_resnet(
        num_classes=num_classes,
        num_blocks=num_blocks,
        head_dropout=head_dropout,
        use_se=use_se,
        se_reduction=se_reduction,
        head_type=head_type,
        head_hidden=head_hidden,
    )
    load_backbone_weights(model, ckpt_path, device=device)
    if freeze_backbone_layers:
        freeze_backbone(model)
        if unfreeze_from_layer is not None:
            unfreeze_from(model, unfreeze_from_layer)
    model.to(device)
    return model
