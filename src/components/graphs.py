import plotly.express as px

def scatter_price_vs_year(df):
    return px.scatter(
        df,
        x="Price",
        y="Year",
        color="Urban Practicality",
        title="Price vs Year by Car Attribute Class",
    )

def box_price_vs_attribute(df):
    return px.box(
        df,
        x="Eco-Image",
        y="Price",
        color="Manufacturer",
        title="Price vs Attribute Score — Grouped Box Plot",
    )

def map_eco_score(df):
    state_avg = df.groupby("State")["Eco-Image"].mean().reset_index()
    fig = px.choropleth(
        state_avg,
        locations="State",
        locationmode="USA-states",
        color="Eco-Image",
        scope="usa",
        title="Average Eco-Image Score by State",
        color_continuous_scale="Viridis",
    )
    return fig
