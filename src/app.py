from dash import Dash, Input, Output
import dash_bootstrap_components as dbc
from components.layout import serve_layout
from data.mock_data import generate_mock_data
from components.graphs import scatter_specs, box_price_vs_attribute, map_attribute_score

# Generate random dataset
df = generate_mock_data()

app = Dash(__name__, external_stylesheets=[dbc.themes.CYBORG])
app.title = "Craigslist Cars"

app.layout = serve_layout(df)

server = app.server

@app.callback(
    Output("specs-scatter", "figure"),
    Input("scatter-x", "value"),
    Input("scatter-y", "value"),
    Input("scatter-color", "value"),
)
def update_spec_scatter(x_col, y_col, color_col):
    return scatter_specs(df, x_col, y_col, color_col)

@app.callback(
    Output("price-attribute-box", "figure"),
    Input("box-attribute", "value"),
    Input("box-spec", "value"),
)
def update_box(attribute, spec_metric):
    return box_price_vs_attribute(df, attribute, spec_metric)

@app.callback(
    Output("eco-map", "figure"),
    Input("map-attribute", "value"),
)
def update_map(attribute):
    return map_attribute_score(df, attribute)

if __name__ == "__main__":
    app.run(debug=True)
