import plotly.express as px

PLOT_BG_STYLE = {
    "template": "plotly_white",
    "paper_bgcolor": "#ffffff",
    "plot_bgcolor": "#ffffff",
    "font": {"color": "#1f2a44"},
}

def scatter_specs(df, x_col, y_col, color_col):
    fig = px.scatter(
        df,
        x=x_col,
        y=y_col,
        color=color_col,
        hover_data={
            "Manufacturer": True,
            "LLM Confidence": ":.2f",
            x_col: True,
            y_col: True,
        },
        title=f"{y_col} vs {x_col} — Specs Scatter",
        color_continuous_scale=px.colors.sequential.Plasma,
    )
    fig.update_traces(
        marker=dict(
            size=11,
            opacity=df["LLM Confidence"],
            line=dict(width=0.6, color="#1f2a44"),
        )
    )
    fig.update_layout(
        **PLOT_BG_STYLE,
        legend_title=color_col,
        margin=dict(l=20, r=20, t=60, b=20),
    )
    return fig

def box_price_vs_attribute(df, attribute_col, spec_col):
    ordered_scores = sorted(df[attribute_col].unique())
    fig = px.box(
        df,
        x=attribute_col,
        y=spec_col,
        color="Manufacturer",
        category_orders={attribute_col: ordered_scores},
        title=f"{spec_col} vs {attribute_col} — Grouped Box Plot",
    )
    fig.update_layout(
        **PLOT_BG_STYLE,
        legend_title="Manufacturer",
        margin=dict(l=20, r=20, t=60, b=20),
    )
    return fig

def map_attribute_score(df, attribute_col):
    state_avg = df.groupby("State")[attribute_col].mean().reset_index()
    fig = px.choropleth(
        state_avg,
        locations="State",
        locationmode="USA-states",
        color=attribute_col,
        scope="usa",
        title=f"Average {attribute_col} Score by State",
        color_continuous_scale="Viridis",
    )
    fig.update_layout(
        **PLOT_BG_STYLE,
        geo=dict(bgcolor="rgba(0,0,0,0)"),
        margin=dict(l=20, r=20, t=60, b=10),
    )
    return fig
