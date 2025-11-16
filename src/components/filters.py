from dash import html, dcc
import dash_bootstrap_components as dbc

LIFESTYLE_SLIDERS = [
    ("Urban Practicality", 3),
    ("Family Friendliness", 4),
    ("Long-Trip Comfort", 3),
    ("Eco-Image", 4),
    ("Maintenance Risk", 2),
]

def filters_section():
    slider_columns = []
    for label, default in LIFESTYLE_SLIDERS:
        slider_columns.append(
            dbc.Col(
                xs=12,
                sm=6,
                md=4,
                lg=2,
                children=html.Div(
                    className="slider-block",
                    children=[
                        html.H6(label, className="filter-label"),
                        dcc.Slider(
                            1,
                            5,
                            1,
                            value=default,
                            marks=None,
                            tooltip={"placement": "bottom"},
                        ),
                    ],
                ),
            )
        )

    return html.Div(
        [
            html.H5("Lifestyle Attributes", className="filter-header-label"),
            dbc.Row(slider_columns, className="g-2"),
        ]
    )
