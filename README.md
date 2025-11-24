# IVDA-Assignment2
Group Project work about Project 14 (craigslist cars)

---

## Login to Kaggle Hub

1. Log in to [Kaggle](https://www.kaggle.com/).
2. Go to your [Account Settings](https://www.kaggle.com/settings).
3. Press **"Create New API Token"** under the **API** section.
4. Place the downloaded file:
   - **Linux:** `~/.kaggle/kaggle.json`  
   - **Windows:** `C:\Users\<YourWindowsUsername>\.kaggle\kaggle.json`

---

## Install and Run the Dashboard

**Prerequisites:** [Node.js](https://nodejs.org/en/download)

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd IVDA-Assignment2
   ```
2. Install dependencies:
   ```bash
   npm install
   ```

3. Run the development server:
   ```bash
    npm run dev

    Open the dashboard in your browser at http://localhost:3000 (default).
    ```

## Project Structure
```
IVDA-Assignment2/
├── dashboard/
│   ├── components/
│   │   └── views/
│   ├── public/
│   └── services/
└── *.ipynb          # various notebooks
```

## Features
- Fetches and processes Craigslist car listings dataset from Kaggle (in Jupyter Notebooks).
- Interactive dashboard with:
   - Price and model filters
   - Location-based visualizations
   - Summary statistics

## Usage
1. (Discover, Cars)
2. (Compare, Attribute Trade-offs)
3. (Explore, Attribute Relationships)
4. (Summarize, Clusters of Similar Cars)
5. (Assess, LLM Attribute Correctness)

## Authors
Group: Interactisuals

| Name,  First Name           | Student ID   | E-mail                             |
|:--------------------------|:-------------|:-------------------------------------|
| Panwar, Shaurya Kishore   | 24-744-856   | shauryakishore.panwar@uzh.ch         |
| Hüsler, Andreas Daniel    | 01-924-695   | andreasdaniel.huesler@uzh.ch         |
| Schneider, Alexandru      | 21-171-905   | alexandru.schneider@uzh.ch           |

## License

This project is licensed under the MIT License. See LICENSE for details.
