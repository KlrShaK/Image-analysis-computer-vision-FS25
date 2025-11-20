from dash import html, dcc
import dash_bootstrap_components as dbc
from .graphs import scatter_specs, box_price_vs_attribute, map_attribute_score
from .filters import filters_section
from .sidebar import sidebar

SCATTER_SPEC_OPTIONS = [
    {"label": "Price ($)", "value": "Price"},
    {"label": "Year", "value": "Year"},
    {"label": "Odometer (mi)", "value": "Odometer"},
    {"label": "Eco-Image Score", "value": "Eco-Image"},
]

LIFESTYLE_OPTIONS = [
    {"label": "Urban Practicality", "value": "Urban Practicality"},
    {"label": "Family Friendliness", "value": "Family Friendliness"},
    {"label": "Long-Trip Comfort", "value": "Long-Trip Comfort"},
    {"label": "Maintenance Risk", "value": "Maintenance Risk"},
    {"label": "Eco-Image", "value": "Eco-Image"},
]

BOX_SPEC_OPTIONS = [
    {"label": "Price ($)", "value": "Price"},
    {"label": "Odometer (mi)", "value": "Odometer"},
    {"label": "Year", "value": "Year"},
]

DEFAULT_SCATTER_CONFIG = {
    "x": "Price",
    "y": "Year",
    "color": "Urban Practicality",
}

DEFAULT_BOX_CONFIG = {
    "attribute": "Eco-Image",
    "spec": "Price",
}

DEFAULT_MAP_ATTRIBUTE = "Eco-Image"

def serve_layout(df):
    return html.Div(
        className="app-container",
        children=[
            sidebar(),
            html.Div(
                className="main-content",
                children=[
                    html.Div(className="top-sliders", children=[filters_section()]),
                    dbc.Row(
                        className="g-3 graph-row",
                        children=[
                            dbc.Col(
                                lg=6,
                                xs=12,
                                children=html.Div(
                                    className="graph-card",
                                    children=[
                                        html.Div(
                                            className="graph-controls",
                                            children=[
                                                html.Div(
                                                    className="control-group",
                                                    children=[
                                                        html.Label("X Axis (Specs)", className="control-label"),
                                                        dcc.Dropdown(
                                                            id="scatter-x",
                                                            options=SCATTER_SPEC_OPTIONS,
                                                            value=DEFAULT_SCATTER_CONFIG["x"],
                                                            clearable=False,
                                                            className="graph-control",
                                                        ),
                                                    ]
                                                ),
                                                html.Div(
                                                    className="control-group",
                                                    children=[
                                                        html.Label("Y Axis (Specs)", className="control-label"),
                                                        dcc.Dropdown(
                                                            id="scatter-y",
                                                            options=SCATTER_SPEC_OPTIONS,
                                                            value=DEFAULT_SCATTER_CONFIG["y"],
                                                            clearable=False,
                                                            className="graph-control",
                                                        ),
                                                    ]
                                                ),
                                                html.Div(
                                                    className="control-group",
                                                    children=[
                                                        html.Label("Lifestyle Attribute Color", className="control-label"),
                                                        dcc.Dropdown(
                                                            id="scatter-color",
                                                            options=LIFESTYLE_OPTIONS,
                                                            value=DEFAULT_SCATTER_CONFIG["color"],
                                                            clearable=False,
                                                            className="graph-control",
                                                        ),
                                                    ]
                                                ),
                                            ],
                                        ),
                                        dcc.Graph(
                                            id="specs-scatter",
                                            figure=scatter_specs(
                                                df,
                                                DEFAULT_SCATTER_CONFIG["x"],
                                                DEFAULT_SCATTER_CONFIG["y"],
                                                DEFAULT_SCATTER_CONFIG["color"],
                                            ),
                                            className="graph-figure",
                                            config={"displaylogo": False},
                                        ),
                                    ],
                                ),
                            ),
                            dbc.Col(
                                lg=6,
                                xs=12,
                                children=html.Div(
                                    className="graph-card",
                                    children=[
                                        html.Div(
                                            className="graph-controls",
                                            children=[
                                                html.Div(
                                                    className="control-group",
                                                    children=[
                                                        html.Label("Lifestyle Axis", className="control-label"),
                                                        dcc.Dropdown(
                                                            id="box-attribute",
                                                            options=LIFESTYLE_OPTIONS,
                                                            value=DEFAULT_BOX_CONFIG["attribute"],
                                                            clearable=False,
                                                            className="graph-control",
                                                        ),
                                                    ]
                                                ),
                                                html.Div(
                                                    className="control-group",
                                                    children=[
                                                        html.Label("Spec Metric", className="control-label"),
                                                        dcc.Dropdown(
                                                            id="box-spec",
                                                            options=BOX_SPEC_OPTIONS,
                                                            value=DEFAULT_BOX_CONFIG["spec"],
                                                            clearable=False,
                                                            className="graph-control",
                                                        ),
                                                    ]
                                                ),
                                            ],
                                        ),
                                        dcc.Graph(
                                            id="price-attribute-box",
                                            figure=box_price_vs_attribute(
                                                df,
                                                DEFAULT_BOX_CONFIG["attribute"],
                                                DEFAULT_BOX_CONFIG["spec"],
                                            ),
                                            className="graph-figure",
                                            config={"displaylogo": False},
                                        ),
                                    ],
                                ),
                            ),
                        ],
                    ),
                    dbc.Row(
                        className="g-3 bottom-row",
                        children=[
                            dbc.Col(
                                lg=5,
                                xs=12,
                                children=html.Div(
                                    className="graph-card summary-card",
                                    children=[
                                        html.H5("KPI Snapshot"),
                                        html.Div(
                                            className="summary-grid",
                                            children=[
                                                html.Div([html.H6("Avg Price"), html.P("$23,569")]),
                                                html.Div([html.H6("Avg Odometer"), html.P("76,623 mi")]),
                                                html.Div([html.H6("Avg Year"), html.P("2018")]),
                                                html.Div([html.H6("Condition"), html.P("3.23 / 5")]),
                                                html.Div([html.H6("Size"), html.P("2.95 / 5")]),
                                                html.Div([html.H6("Results"), html.P("219 cars")]),
                                            ],
                                        ),
                                    ],
                                ),
                            ),
                            dbc.Col(
                                lg=7,
                                xs=12,
                                children=html.Div(
                                    className="graph-card",
                                    children=[
                                        html.Div(
                                            className="graph-controls",
                                            children=[
                                                html.Div(
                                                    className="control-group",
                                                    children=[
                                                        html.Label("Lifestyle Attribute", className="control-label"),
                                                        dcc.Dropdown(
                                                            id="map-attribute",
                                                            options=LIFESTYLE_OPTIONS,
                                                            value=DEFAULT_MAP_ATTRIBUTE,
                                                            clearable=False,
                                                            className="graph-control",
                                                        ),
                                                    ],
                                                ),
                                            ],
                                        ),
                                        dcc.Graph(
                                            id="eco-map",
                                            figure=map_attribute_score(df, DEFAULT_MAP_ATTRIBUTE),
                                            className="graph-figure",
                                            config={"displaylogo": False},
                                        ),
                                    ],
                                ),
                            ),
                        ],
                    ),
                ],
            ),
        ],
    )
