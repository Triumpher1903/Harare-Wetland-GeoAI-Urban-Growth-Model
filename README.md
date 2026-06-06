# Harare-Wetland-GeoAI-Urban-Growth-Model

## Overview
A Random Forest-based urban growth model for Harare, Zimbabwe,
built in Google Earth Engine. Trained on 1990–2020 LULC data
and validated against a withheld 2025 LULC map.

## Study Area
Harare Metropolitan Province, Zimbabwe

## Methodology
- Classifier: Random Forest (150 trees)
- Training data: LULC 1990, 2000, 2010, 2020
- Drivers: DEM, Slope, Distance to Roads, Distance to Rivers
- Validation: 5-year temporal holdout (2025 observed LULC)
- Metrics: Overall Accuracy, Kappa, Figure of Merit (FoM), ROC

## Scenarios
| Scenario | Description |
|---|---|
| Business-as-Usual (BAU) | Unregulated historical sprawl continues |
| Strict Protection | Wetlands legally zoned off-limits |
| Smart Growth | Infill-only within 500 m of existing urban |

## How to Run
1. Open [Google Earth Engine Code Editor](https://code.earthengine.google.com)
2. Copy the contents of `Harare_GeoAI_Urban_Growth_Model.js`
3. Paste into a new script and click **Run**

## Data Sources
- LULC maps: Classified Landsat imagery (Random Forest, GEE)
- DEM: [your source]
- Roads/Rivers proximity: [your source]
- Wetlands boundary: Harare City Council / [your source]

## Author
[Your Name] — [Your Institution] — [Year]

## License
MIT License
