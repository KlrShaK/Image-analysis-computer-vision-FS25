from dash import html, dcc
import dash_bootstrap_components as dbc

def sidebar():
    return html.Div(
        className="sidebar",
        children=[
            html.H2("T14 Interactisuals", className="logo"),
            html.Div(className="divider"),
            html.H5("Filters"),

            html.Label("Price Range ($5K – $20K)", className="filter-label"),
            dcc.RangeSlider(5000, 20000, 1000, value=[8000, 18000],
                            tooltip={"placement": "bottom"}),

            html.Label("Cylinders", className="filter-label"),
            dcc.Dropdown(
                ["4", "6", "8"],
                value="6",
                clearable=False
            ),

            html.Label("Manufacturer", className="filter-label"),
            dcc.Checklist(
                ["Ford", "Chevrolet", "Toyota", "Mercedes"],
                value=["Ford", "Chevrolet"],
                inputStyle={"margin-right": "6px"},
                inline=False
            ),

            html.Label("Year", className="filter-label"),
            dcc.Slider(2005, 2023, 2, value=2015, tooltip={"placement": "bottom"}),

            html.Div(className="divider"),
            html.H5("Top Matches for You:"),
            html.Ul([
                html.Li("Ford Bronco — 2014 — $10K — 50K mi"),
                html.Li("Ford Bronco — 2016 — $12K — 65K mi"),
                html.Li("Ford Bronco — 2018 — $15K — 70K mi"),
                html.Li("Ford Bronco — 2019 — $18K — 80K mi"),
                html.Li("Ford Bronco — 2020 — $20K — 90K mi"),
            ]),
            dbc.Button("Explore More →", color="warning", className="explore-btn")
        ]
    )
