Title: Craigslist Cars: Visualizing Lifestyle Fit
========

Topic ID: 14

*We would like to apply different input and output combinations of the LLM to receive our lifestyle attributes (i.e. urban practicality, long-trip comfort, family friendliness, eco-image, maintenance risk) to check what combinations work best.*


# Input

Use the followings column variation as input....

## Based on All Columns

* *all columns*

## Many Columns

* condition
* cylinders
* drive
* fuel
* manufacturer
* model
* odometer
* size
* transmission
* type
* description

## Based on Description

* description

## Selected Columns

* type
* model
* manufacturer

## Selected Columns  + Description

* type
* model
* manufacturer
* description


# Output

... and categorize each car (i.e. each line in the dataset) into life style attributes

* urban
* practicality
* long-trip comfort
* family friendliness
* eco-image
* maintenance risk

**note: we probably should add a "n/a" category**

The output should looks as follows:

## Simple

Add one column which contains the best categorization.

## Probabilistic

Add six columns (for each of the possible categorizations) and give the probability that it falls in the respective category. Note that each column should have a value between 0 and 1, and the sum across als six columns should sum up to 1.000 . 

## Stars

Add six columns, for each column independently, rate each car on a scale from 0 to 5, how well it fits the category.
