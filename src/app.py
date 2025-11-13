from dash import Dash
import dash_bootstrap_components as dbc
from components.layout import serve_layout
from data.mock_data import generate_mock_data

# Generate random dataset
df = generate_mock_data()

app = Dash(__name__, external_stylesheets=[dbc.themes.CYBORG])
app.title = "Craigslist Cars"

app.layout = serve_layout(df)

server = app.server

if __name__ == "__main__":
    app.run(debug=True)
