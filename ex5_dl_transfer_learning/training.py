from tqdm import tqdm
import matplotlib.pyplot as plt

import os
import numpy as np
import torch
from torch import nn
from torch.utils.data import DataLoader
from torch.optim.lr_scheduler import ReduceLROnPlateau

from evaluation import evaluate_model


def train_model(
    model,
    train_loader,
    val_loader, 
    num_epochs,
    optimizer,
    device, 
    save_path=f"./ckpt/model.pt",
    scheduler=None,
    patience=7,
    grad_clip=None,
    label_smoothing=0.0,
    mixup_alpha=0.0,
):
    """
    Feel free to change the arguments of this function - if necessary.

    Trains the model on the given dataset. Selects the best model based on the
    validation set and saves it to the given path. 
    Inputs: 
        model: The model to train [nn.Module]
        train_loader: The training data loader [DataLoader]
        val_loader: The validation data loader [DataLoader]
        num_epochs: The number of epochs to train for [int]
        optimizer: The optimizer [Any]
        best_of: The metric to use for validation [str: "loss" or "accuracy"]
        device: The device to train on [str: cpu, cuda, or mps]
        save_path: The path to save the model to [str]
        scheduler: Optional learning rate scheduler
        patience: Early stopping patience
        grad_clip: Optional gradient clipping value
        label_smoothing: Cross-entropy label smoothing (0.0 disables)
        mixup_alpha: Mixup alpha (0.0 disables)
    Output:
        Dictionary containing the training and validation losses and accuracies
        at each epoch. Also contains the epoch number of the best model.
    """

    if label_smoothing > 0:
        criterion = nn.CrossEntropyLoss(label_smoothing=label_smoothing)
    else:
        criterion = nn.CrossEntropyLoss()
    model.to(device)
    history = {
        "train_loss": [],
        "train_acc": [],
        "val_loss": [],
        "val_acc": [],
        "best_epoch": None,
        "best_acc": 0.0,
    }

    best_acc = -1.0
    epochs_no_improve = 0
    os.makedirs(os.path.dirname(save_path), exist_ok=True)

    for epoch in range(num_epochs):
        model.train()
        running_loss, correct, total = 0.0, 0, 0

        for images, labels in tqdm(train_loader, desc=f"Epoch {epoch+1}/{num_epochs}"):
            images = images.to(device)
            labels = labels.long().to(device)

            optimizer.zero_grad()
            if mixup_alpha > 0:
                lam = np.random.beta(mixup_alpha, mixup_alpha)
                perm = torch.randperm(images.size(0), device=device)
                mixed_images = lam * images + (1 - lam) * images[perm]
                labels_a = labels
                labels_b = labels[perm]
                outputs = model(mixed_images)
                loss = lam * criterion(outputs, labels_a) + (1 - lam) * criterion(outputs, labels_b)
            else:
                outputs = model(images)
                loss = criterion(outputs, labels)
            loss.backward()

            if grad_clip is not None:
                nn.utils.clip_grad_norm_(model.parameters(), grad_clip)

            optimizer.step()

            running_loss += loss.item() * images.size(0)
            preds = outputs.argmax(dim=1)
            if mixup_alpha > 0:
                correct += (lam * (preds == labels_a).float()
                           + (1 - lam) * (preds == labels_b).float()).sum().item()
            else:
                correct += (preds == labels).sum().item()
            total += labels.size(0)

        epoch_loss = running_loss / total
        epoch_acc = correct / total
        history["train_loss"].append(epoch_loss)
        history["train_acc"].append(epoch_acc)

        # validation
        model.eval()
        val_running_loss, val_correct, val_total = 0.0, 0, 0
        with torch.no_grad():
            for images, labels in val_loader:
                images = images.to(device)
                labels = labels.long().to(device)

                outputs = model(images)
                loss = criterion(outputs, labels)

                val_running_loss += loss.item() * images.size(0)
                preds = outputs.argmax(dim=1)
                val_correct += (preds == labels).sum().item()
                val_total += labels.size(0)

        val_loss = val_running_loss / val_total
        val_acc = val_correct / val_total
        history["val_loss"].append(val_loss)
        history["val_acc"].append(val_acc)

        if scheduler is not None:
            if isinstance(scheduler, ReduceLROnPlateau):
                scheduler.step(val_loss)
            else:
                scheduler.step()

        # checkpoint if improved
        if val_acc > best_acc:
            best_acc = val_acc
            epochs_no_improve = 0
            history["best_epoch"] = epoch
            history["best_acc"] = best_acc
            torch.save(
                {
                    "epoch": epoch,
                    "model_state_dict": model.state_dict(),
                    "optimizer_state_dict": optimizer.state_dict(),
                    "val_acc": val_acc,
                },
                save_path,
            )
        else:
            epochs_no_improve += 1

        if patience is not None and epochs_no_improve >= patience:
            break

    return history
