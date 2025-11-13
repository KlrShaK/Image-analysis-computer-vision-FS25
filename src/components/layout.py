from dash import html, dcc
import dash_bootstrap_components as dbc
from .graphs import scatter_price_vs_year, box_price_vs_attribute, map_eco_score
from .filters import filters_section
from .sidebar import sidebar

def serve_layout(df):
    return html.Div(
        className="app-container",
        children=[
            sidebar(),
            html.Div(
                className="main-content",
                children=[
                    html.Div(className="top-sliders", children=[filters_section()]),
                    dbc.Row([
                        dbc.Col(dcc.Graph(figure=scatter_price_vs_year(df)), class_name="graph"),
                        dbc.Col(dcc.Graph(figure=box_price_vs_attribute(df)), class_name="graph"),
                    ], className="graph-row"),
                    dbc.Row([
                        dbc.Col(html.Div([
                            html.Div(className="summary-grid", children=[
                                html.Div([html.H6("Avg Price"), html.P("$23,569")]),
                                html.Div([html.H6("Avg Odometer"), html.P("76,623 mi")]),
                                html.Div([html.H6("Avg Year"), html.P("2018")]),
                                html.Div([html.H6("Condition"), html.P("3.23 / 5")]),
                                html.Div([html.H6("Size"), html.P("2.95 / 5")]),
                                html.Div([html.H6("Results"), html.P("219 cars")]),
                            ])
                        ])),
                        dbc.Col(dcc.Graph(figure=map_eco_score(df)), class_name="graph"),
                    ], className="bottom-row"),
                ]
            ),
        ]
    )
