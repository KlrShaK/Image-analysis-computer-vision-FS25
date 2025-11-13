from dash import html, dcc
import dash_bootstrap_components as dbc

def filters_section():
    return html.Div([
        html.H5("Lifestyle Attributes", className="filter-header-label"),
        dbc.Row([
            dbc.Col([
                html.H6("Urban Practicality", className="filter-label"),
                dcc.Slider(1, 5, 1, value=3, marks=None, tooltip={"placement": "bottom"})
                ], width=2),
            dbc.Col([
                html.H6("Urban Practicality", className="filter-label"),
                dcc.Slider(1, 5, 1, value=4, marks=None, tooltip={"placement": "bottom"})
                ], width=2),
            dbc.Col([
                html.H6("Urban Practicality", className="filter-label"),
                dcc.Slider(1, 5, 1, value=2, marks=None, tooltip={"placement": "bottom"})
                ], width=2),
            dbc.Col([
                html.H6("Urban Practicality", className="filter-label"),
                dcc.Slider(1, 5, 1, value=5, marks=None, tooltip={"placement": "bottom"})
                ], width=2),
            dbc.Col([
                html.H6("Urban Practicality", className="filter-label"),
                dcc.Slider(1, 5, 1, value=3, marks=None, tooltip={"placement": "bottom"})
                ], width=2),
        ])
    ])
