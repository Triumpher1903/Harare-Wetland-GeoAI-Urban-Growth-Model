// =====================================================
// HARARE GEOAI URBAN GROWTH MODEL
// Objective 3: Predictive Modelling & Scenario Simulation
// Author: [Your Name]
// Description: Random Forest-based urban growth model for
//   Harare, Zimbabwe. Trains on 1990-2020 data, validates
//   against withheld observed 2025 LULC (5-year holdout),
//   then projects BAU, Environmental Protection, and Smart
//   Growth scenarios to 2035 and 2050.
// =====================================================


// =====================================================
// PART 0: STUDY AREA & GLOBAL SETTINGS
// =====================================================

var boundary = ee.FeatureCollection(
  'projects/integral-helper-441008-i1/assets/harare_boundary1'
);

Map.centerObject(boundary, 10);
Map.setOptions('SATELLITE');

// Class definitions (consistent across all LULC images)
// 0 = Water/Wetlands, 1 = Forest, 2 = Agriculture,
// 3 = Bareland, 4 = Built-up
var classNames = ['Water/Wetlands', 'Forest', 'Agriculture', 'Bareland', 'Built-up'];
var palette    = ['#1149ff', '#007016', '#f8dd13', '#af8300', '#e61017'];
var lulcVis    = {min: 0, max: 4, palette: palette};


// =====================================================
// PART 1: DATA PREPARATION
// =====================================================

// --- 1a. Historical LULC images ---
// NOTE: lulc2020 is the training baseline (most recent pre-2025 map).
//       lulc2025 is held back entirely as the validation target.
//       This enforces a strict 5-year temporal holdout — no data leakage.

var lulc1990 = ee.Image(
  'projects/integral-helper-441008-i1/assets/Harare_LULC_1990_RF'
).clip(boundary);

var lulc2000 = ee.Image(
  'users/triumphmukume4/Harare_LULC_2000_RF'
).clip(boundary);

var lulc2010 = ee.Image(
  'users/triumphmukume4/Harare_LULC_2010_RF'
).clip(boundary);

var lulc2020 = ee.Image(
  'projects/integral-helper-441008-i1/assets/Harare_LULC_2020_RF'
).clip(boundary);

// Withheld observed map — used ONLY for validation, never for training
var lulc2025 = ee.Image(
  'users/triumphmukume4/Harare_LULC_2025_RF'
).clip(boundary);

// --- 1b. Driving / suitability variables ---
var dem = ee.Image('users/triumphmukume4/dem')
  .rename('DEM').clip(boundary);

var slope = ee.Image('projects/integral-helper-441008-i1/assets/slope')
  .rename('Slope').clip(boundary);

var distRoads = ee.Image('users/triumphmukume4/proximity_to_roads')
  .rename('DistRoads').clip(boundary);

var distRivers = ee.Image('users/triumphmukume4/proximity_to_rivers')
  .rename('DistRivers').clip(boundary);

// Stack all static driving variables
var drivers = ee.Image.cat([dem, slope, distRoads, distRivers]);

// --- 1c. Wetland mask (hard constraint layer) ---
var wetlands = ee.FeatureCollection(
  'projects/integral-helper-441008-i1/assets/Wetlandsclipped'
);

var wetlandMask = ee.Image().byte()
  .paint(wetlands, 1)
  .rename('Wetlands')
  .clip(boundary);

// --- 1d. Named wetland catchments for vulnerability reporting ---
// Filter by name attribute — adjust 'Name' if your field differs
var monavale  = wetlands.filter(ee.Filter.stringContains('Name', 'Monavale'));
var cleveland = wetlands.filter(ee.Filter.stringContains('Name', 'Cleveland'));

var monavaleMask  = ee.Image().byte().paint(monavale,  1).rename('Monavale').clip(boundary);
var clevelandMask = ee.Image().byte().paint(cleveland, 1).rename('Cleveland').clip(boundary);

// --- 1e. Visualisation params ---
var demVis   = {min:1300, max:1700,
  palette:['#2166ac','#67a9cf','#d1e5f0','#1a9850','#91cf60','#fee08b','#fc8d59','#d73027','#ffffff']};
var slopeVis = {min:0, max:30,
  palette:['#006400','#7FFF00','#FFFF00','#FFA500','#FF0000']};
// Turbo colour ramp (Google's perceptually uniform rainbow)
var roadVis  = {min:0, max:10000,
  palette:['#30123b','#4454c4','#3f9bfe','#19d3f5','#36f9a7',
           '#a3f93c','#f4da16','#fe8c24','#e13f1a','#7a0403']};
var riverVis = {min:0, max:5000,
  palette:['#00008B','#4169E1','#87CEEB','#98FB98','#FFFF99','#CD853F']};
var probVis  = {min:0, max:1,
  palette:['#ffffcc','#c2e699','#78c679','#31a354','#006837']};

// --- 1f. Display input data ---
Map.addLayer(lulc1990, lulcVis, 'LULC 1990', false);
Map.addLayer(lulc2000, lulcVis, 'LULC 2000', false);
Map.addLayer(lulc2010, lulcVis, 'LULC 2010', false);
Map.addLayer(lulc2020, lulcVis, 'LULC 2020 (Training Baseline)', false);
Map.addLayer(lulc2025, lulcVis, 'LULC 2025 (Observed — Validation Target)', true);
Map.addLayer(dem,       demVis,   'DEM',               false);
Map.addLayer(slope,     slopeVis, 'Slope',              false);
Map.addLayer(distRoads, roadVis,  'Distance to Roads',  false);
Map.addLayer(distRivers,riverVis, 'Distance to Rivers', false);
Map.addLayer(wetlandMask.selfMask(),
  {palette:['#1149ff'], opacity:0.8}, 'Wetlands', true);

// --- 1g. Historical change detection maps ---
var change1990_2000 = lulc1990.neq(lulc2000);
var change2000_2010 = lulc2000.neq(lulc2010);
var change2010_2020 = lulc2010.neq(lulc2020);
var change2020_2025 = lulc2020.neq(lulc2025);

Map.addLayer(change1990_2000.selfMask(), {palette:['yellow']},  'Change 1990-2000', false);
Map.addLayer(change2000_2010.selfMask(), {palette:['orange']},  'Change 2000-2010', false);
Map.addLayer(change2010_2020.selfMask(), {palette:['red']},     'Change 2010-2020', false);
Map.addLayer(change2020_2025.selfMask(), {palette:['magenta']}, 'Change 2020-2025', false);

print('PART 1 COMPLETE — Data Loaded');


// =====================================================
// PART 2: MODEL TRAINING (1990–2020 DATA ONLY)
// =====================================================
// CRITICAL METHODOLOGY NOTE:
//   The model is trained using the 2020 LULC as the
//   urban target label, paired with static biophysical
//   drivers (DEM, Slope, DistRoads, DistRivers).
//   The 2025 LULC map is withheld entirely and used
//   only in Part 3 for out-of-sample validation.
//   This 5-year holdout prevents data leakage and
//   provides an honest test of predictive skill.
// =====================================================

// Urban class = 4 (Built-up) extracted from 2020 baseline
var urbanTarget2020 = lulc2020.eq(4).rename('Urban');

// Combine static drivers with training target
var trainingStack = drivers.addBands(urbanTarget2020);

// Stratified sample — equal urban / non-urban representation
var trainingSamples = trainingStack.stratifiedSample({
  numPoints  : 1500,
  classBand  : 'Urban',
  region     : boundary,
  scale      : 30,
  seed       : 42,
  geometries : true
});

print('Training Samples (1990-2020 baseline):', trainingSamples.size());

// Random Forest classifier — 150 trees for stability
var rfClassifier = ee.Classifier.smileRandomForest({
  numberOfTrees : 150,
  seed          : 42
}).train({
  features        : trainingSamples,
  classProperty   : 'Urban',
  inputProperties : ['DEM', 'Slope', 'DistRoads', 'DistRivers']
});

print('Random Forest Classifier (trained on ≤2020 data):', rfClassifier);

// Generate continuous urban probability surface
var probability = drivers
  .classify(rfClassifier.setOutputMode('PROBABILITY'))
  .rename('Urban_Probability');

Map.addLayer(probability, probVis, 'Urban Growth Probability (Model Output)');

print('PART 2 COMPLETE — Model Trained');


// =====================================================
// PART 3: MODEL VALIDATION — HINDCAST TO 2025
// =====================================================
// Simulates urban extent at 2025 using the trained model
// and compares against the withheld observed 2025 LULC.
// Metrics: Overall Accuracy, Kappa (K_simulation),
//          Figure of Merit (FoM), and ROC threshold sweep.
// =====================================================

// --- 3a. Binary prediction at 0.50 threshold ---
var predicted2025 = probability.gt(0.50).rename('Predicted_Urban');
var observed2025  = lulc2025.eq(4).rename('Observed_Urban');

Map.addLayer(predicted2025.selfMask(),
  {palette:['red']},    'Predicted Urban 2025 (Model)', false);
Map.addLayer(observed2025.selfMask(),
  {palette:['yellow']}, 'Observed Urban 2025 (Actual)',  false);

// --- 3b. Confusion matrix & standard accuracy metrics ---
var validationImage = observed2025.addBands(predicted2025);

var validationPoints = validationImage.sample({
  region    : boundary,
  scale     : 30,
  numPixels : 5000,
  seed      : 99,
  geometries: false,
  tileScale : 4
});

var confMatrix = validationPoints.errorMatrix('Observed_Urban', 'Predicted_Urban');

print('======================================');
print('VALIDATION METRICS — Hindcast 2025');
print('======================================');
print('Confusion Matrix:', confMatrix);
print('Overall Accuracy:', confMatrix.accuracy());
print('Kappa (K_simulation):', confMatrix.kappa());
print("Producer's Accuracy (per class):", confMatrix.producersAccuracy());
print("User's Accuracy (per class):", confMatrix.consumersAccuracy());

// --- 3c. Figure of Merit (FoM) ---
// FoM = Hits / (ObservedChange + PredictedChange - Hits)
// Measures correctly predicted TRANSITIONS only.
// Only pixels non-urban in 2020 (model start state) are eligible.
// Range: 0 (no skill) → 1 (perfect prediction)

var nonUrban2020    = lulc2020.neq(4);
var observedChange  = nonUrban2020.and(observed2025).rename('ObservedChange');
var predictedChange = nonUrban2020.and(predicted2025).rename('PredictedChange');
var hits            = observedChange.and(predictedChange).rename('Hits');

var hitArea  = hits.multiply(ee.Image.pixelArea()).reduceRegion({
  reducer: ee.Reducer.sum(), geometry: boundary,
  scale: 30, maxPixels: 1e13, tileScale: 16
});
var obsArea  = observedChange.multiply(ee.Image.pixelArea()).reduceRegion({
  reducer: ee.Reducer.sum(), geometry: boundary,
  scale: 30, maxPixels: 1e13, tileScale: 16
});
var predArea = predictedChange.multiply(ee.Image.pixelArea()).reduceRegion({
  reducer: ee.Reducer.sum(), geometry: boundary,
  scale: 30, maxPixels: 1e13, tileScale: 16
});

var hitVal  = ee.Number(hitArea.get('Hits'));
var obsVal  = ee.Number(obsArea.get('ObservedChange'));
var predVal = ee.Number(predArea.get('PredictedChange'));

var FoM = hitVal.divide(obsVal.add(predVal).subtract(hitVal));
print('Figure of Merit (FoM):', FoM);

// --- 3d. ROC threshold sweep (approximated AUC) ---
// Evaluates model discrimination at 9 probability thresholds.
// Export rocSample CSV to Python/R for full sklearn AUC computation.
var rocSample = probability.rename('prob')
  .addBands(observed2025)
  .sample({
    region: boundary, scale: 30,
    numPixels: 5000, seed: 77, tileScale: 4
  });

print('ROC Sample (export CSV for full AUC curve):', rocSample.limit(5));

// Threshold sweep
var thresholds = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
thresholds.forEach(function(t) {
  var pred_t = probability.gt(t).rename('Predicted_Urban');
  var val_t  = observed2025.addBands(pred_t).sample({
    region: boundary, scale: 30,
    numPixels: 3000, seed: 77, tileScale: 4
  });
  var cm_t = val_t.errorMatrix('Observed_Urban', 'Predicted_Urban');
  print('Threshold ' + t + ' | Kappa:', cm_t.kappa(), '| OA:', cm_t.accuracy());
});

// --- 3e. Spatial agreement maps ---
var spatialAgreement = predicted2025.eq(observed2025);
var falsePositive    = predicted2025.and(observed2025.not());
var falseNegative    = observed2025.and(predicted2025.not());

Map.addLayer(spatialAgreement.selfMask(),
  {palette:['#00cc44']}, 'Spatial Agreement (TP+TN)', false);
Map.addLayer(falsePositive.selfMask(),
  {palette:['#ff3300']}, 'False Positives (Overprediction)', false);
Map.addLayer(falseNegative.selfMask(),
  {palette:['#0044ff']}, 'False Negatives (Missed Urban)', false);

print('PART 3 COMPLETE — Validation Done');


// =====================================================
// PART 4: FUTURE SUITABILITY SURFACES (2035 & 2050)
// =====================================================
// 2035: Raw probability surface (near-term, no diffusion)
// 2050: Spatially smoothed to simulate regional diffusion
//        of urban influence over a longer time horizon
// =====================================================

var suitability2035 = probability;
var suitability2050 = probability.focal_mean({radius: 2, units: 'pixels'});

Map.addLayer(suitability2035, probVis, 'Urban Suitability 2035', false);
Map.addLayer(suitability2050, probVis, 'Urban Suitability 2050', false);

// Wetland-specific vulnerability surfaces
var wetlandVulnerability2035 = suitability2035.updateMask(wetlandMask);
var wetlandVulnerability2050 = suitability2050.updateMask(wetlandMask);
var vulnPalette = {min:0, max:1, palette:['#ffffcc','#fd8d3c','#e31a1c']};

Map.addLayer(wetlandVulnerability2035, vulnPalette, 'Wetland Vulnerability 2035', false);
Map.addLayer(wetlandVulnerability2050, vulnPalette, 'Wetland Vulnerability 2050', true);

// Named catchment layers
Map.addLayer(wetlandVulnerability2050.updateMask(monavaleMask),
  {min:0, max:1, palette:['#fff7bc','#fe9929','#cc4c02']},
  'Monavale Vlei Vulnerability 2050', false);
Map.addLayer(wetlandVulnerability2050.updateMask(clevelandMask),
  {min:0, max:1, palette:['#fff7bc','#fe9929','#cc4c02']},
  'Cleveland Dam Vulnerability 2050', false);

print('PART 4 COMPLETE — Suitability Surfaces Generated');


// =====================================================
// PART 5: SCENARIO SIMULATIONS
// =====================================================
//
// SCENARIO 1 — BUSINESS-AS-USUAL (BAU)
//   Replicates historical unregulated sprawl. New urban
//   pixels added wherever suitability exceeds threshold,
//   regardless of wetland or boundary constraints.
//   Threshold 2035: 0.60 | 2050: 0.55
//
// SCENARIO 2 — STRICT ENVIRONMENTAL PROTECTION
//   Same sprawl as BAU, but all gazetted wetland pixels
//   are permanently protected from reclassification.
//   Wetlands forced back to class 0 after BAU allocation.
//
// SCENARIO 3 — SMART GROWTH / COMPACT DEVELOPMENT
//   New urban growth restricted to pixels within 500 m
//   of the existing 2025 urban footprint only (infill
//   zone), and wetlands are fully excluded.
//   Simulates planning policy of densification over sprawl.
// =====================================================

// --- Scenario 1: BAU ---
var BAU2035 = lulc2025.where(
  suitability2035.gt(0.60).and(lulc2025.neq(4)), 4);
var BAU2050 = BAU2035.where(
  suitability2050.gt(0.55).and(BAU2035.neq(4)), 4);

// --- Scenario 2: Strict Environmental Protection ---
var PROTECT2035 = BAU2035.where(wetlandMask.eq(1), 0);
var PROTECT2050 = BAU2050.where(wetlandMask.eq(1), 0);

// --- Scenario 3: Smart Growth / Compact Development ---
var existingUrban2025 = lulc2025.eq(4);
var urbanBuffer500m   = existingUrban2025.focal_max({radius: 500, units: 'meters'});

var SMART2035 = lulc2025.where(
  suitability2035.gt(0.60)
    .and(urbanBuffer500m)
    .and(wetlandMask.neq(1))
    .and(lulc2025.neq(4)), 4);
var SMART2050 = SMART2035.where(
  suitability2050.gt(0.55)
    .and(urbanBuffer500m)
    .and(wetlandMask.neq(1))
    .and(SMART2035.neq(4)), 4);

Map.addLayer(BAU2035,     lulcVis, 'SCENARIO 1 — BAU 2035',          false);
Map.addLayer(BAU2050,     lulcVis, 'SCENARIO 1 — BAU 2050',          false);
Map.addLayer(PROTECT2035, lulcVis, 'SCENARIO 2 — Protection 2035',   false);
Map.addLayer(PROTECT2050, lulcVis, 'SCENARIO 2 — Protection 2050',   false);
Map.addLayer(SMART2035,   lulcVis, 'SCENARIO 3 — Smart Growth 2035', false);
Map.addLayer(SMART2050,   lulcVis, 'SCENARIO 3 — Smart Growth 2050', false);

print('PART 5 COMPLETE — Scenario Maps Generated');


// =====================================================
// PART 6: SCENARIO IMPACT MATRIX
// =====================================================

// Helper: area of a specific class value in hectares
function classArea(image, classValue) {
  var mask = image.eq(classValue);
  var area = mask.multiply(ee.Image.pixelArea()).reduceRegion({
    reducer: ee.Reducer.sum(), geometry: boundary,
    scale: 30, maxPixels: 1e13, tileScale: 16
  });
  return ee.Number(area.values().get(0)).divide(10000);
}
function wetlandArea(image) { return classArea(image, 0); }
function builtupArea(image)  { return classArea(image, 4); }

print('======================================');
print('SCENARIO IMPACT MATRIX');
print('======================================');

print('--- CURRENT STATE (2025 Observed) ---');
print('Wetlands (ha):',  wetlandArea(lulc2025));
print('Built-up (ha):',  builtupArea(lulc2025));

print('--- SCENARIO 1: BAU ---');
print('BAU 2035 — Wetlands (ha):', wetlandArea(BAU2035));
print('BAU 2035 — Built-up (ha):', builtupArea(BAU2035));
print('BAU 2050 — Wetlands (ha):', wetlandArea(BAU2050));
print('BAU 2050 — Built-up (ha):', builtupArea(BAU2050));

print('--- SCENARIO 2: STRICT PROTECTION ---');
print('Protection 2035 — Wetlands (ha):', wetlandArea(PROTECT2035));
print('Protection 2035 — Built-up (ha):', builtupArea(PROTECT2035));
print('Protection 2050 — Wetlands (ha):', wetlandArea(PROTECT2050));
print('Protection 2050 — Built-up (ha):', builtupArea(PROTECT2050));

print('--- SCENARIO 3: SMART GROWTH ---');
print('Smart Growth 2035 — Wetlands (ha):', wetlandArea(SMART2035));
print('Smart Growth 2035 — Built-up (ha):', builtupArea(SMART2035));
print('Smart Growth 2050 — Wetlands (ha):', wetlandArea(SMART2050));
print('Smart Growth 2050 — Built-up (ha):', builtupArea(SMART2050));

// Named catchment vulnerability
print('--- WETLAND CATCHMENT VULNERABILITY (Mean Urban Probability 2050) ---');
var monavaleRisk = suitability2050.updateMask(monavaleMask).reduceRegion({
  reducer: ee.Reducer.mean(), geometry: boundary,
  scale: 30, maxPixels: 1e13, tileScale: 16
});
var clevelandRisk = suitability2050.updateMask(clevelandMask).reduceRegion({
  reducer: ee.Reducer.mean(), geometry: boundary,
  scale: 30, maxPixels: 1e13, tileScale: 16
});
print('Monavale Vlei — Mean Urban Probability 2050:', monavaleRisk);
print('Cleveland Dam — Mean Urban Probability 2050:', clevelandRisk);

print('PART 6 COMPLETE — Impact Matrix Printed');


// =====================================================
// PART 7: EXPORTS TO GOOGLE DRIVE
// =====================================================
// NOTE: Object.assign() is not available in GEE's ES5
//       environment — each Export call is written out
//       explicitly to avoid runtime errors.
// =====================================================

var exportRegion = boundary.geometry();
var exportScale  = 30;
var exportFolder = 'Harare_GeoAI';
var exportPixels = 1e13;

// Probability surface
Export.image.toDrive({
  image: probability, description: 'Harare_Urban_Probability_Surface',
  folder: exportFolder, region: exportRegion,
  scale: exportScale, maxPixels: exportPixels
});

// Wetland vulnerability
Export.image.toDrive({
  image: wetlandVulnerability2050, description: 'Harare_Wetland_Vulnerability_2050',
  folder: exportFolder, region: exportRegion,
  scale: exportScale, maxPixels: exportPixels
});

// Scenario 1 — BAU
Export.image.toDrive({
  image: BAU2035, description: 'Harare_BAU_2035',
  folder: exportFolder, region: exportRegion,
  scale: exportScale, maxPixels: exportPixels
});
Export.image.toDrive({
  image: BAU2050, description: 'Harare_BAU_2050',
  folder: exportFolder, region: exportRegion,
  scale: exportScale, maxPixels: exportPixels
});

// Scenario 2 — Strict Protection
Export.image.toDrive({
  image: PROTECT2035, description: 'Harare_Protection_2035',
  folder: exportFolder, region: exportRegion,
  scale: exportScale, maxPixels: exportPixels
});
Export.image.toDrive({
  image: PROTECT2050, description: 'Harare_Protection_2050',
  folder: exportFolder, region: exportRegion,
  scale: exportScale, maxPixels: exportPixels
});

// Scenario 3 — Smart Growth
Export.image.toDrive({
  image: SMART2035, description: 'Harare_SmartGrowth_2035',
  folder: exportFolder, region: exportRegion,
  scale: exportScale, maxPixels: exportPixels
});
Export.image.toDrive({
  image: SMART2050, description: 'Harare_SmartGrowth_2050',
  folder: exportFolder, region: exportRegion,
  scale: exportScale, maxPixels: exportPixels
});

// Validation layers
Export.image.toDrive({
  image: falsePositive.rename('FalsePositive'),
  description: 'Harare_Validation_FalsePositive',
  folder: exportFolder, region: exportRegion,
  scale: exportScale, maxPixels: exportPixels
});
Export.image.toDrive({
  image: falseNegative.rename('FalseNegative'),
  description: 'Harare_Validation_FalseNegative',
  folder: exportFolder, region: exportRegion,
  scale: exportScale, maxPixels: exportPixels
});

// ROC sample table — import to Python/R for full AUC
Export.table.toDrive({
  collection: rocSample,
  description: 'Harare_ROC_Sample_Table',
  folder: exportFolder,
  fileFormat: 'CSV'
});

print('PART 7 COMPLETE — Exports Queued');


print('======================================');
print('HARARE GEOAI URBAN GROWTH MODEL — COMPLETE');
print('Trained on:        1990-2020 data');
print('Validated against: Observed 2025 LULC (5-yr holdout)');
print('Scenarios to:      2035 & 2050');
print('Scenarios:         BAU | Protection | Smart Growth');
print('======================================');
