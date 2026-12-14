"""
Raichur DISTRICT crop-yield model: validate -> features -> gate -> split -> train -> evaluate.

    python analysis/train_yield_model.py                 # one model per crop x season
    python analysis/train_yield_model.py --pooled        # one model across series (+ crop/season one-hot)
    python analysis/train_yield_model.py --help

Run with a Python that has numpy, scikit-learn and xgboost (on this machine:
the main Python 3.14, not backend/.venv). Validation alone needs no extra
packages: python analysis/validate_yield_data.py

SCOPE. Targets are Raichur DISTRICT yields (DES/ICRISAT). Every output is
labelled "Raichur district estimate"; nothing here is a Sindhanur-specific or
field-level prediction.

REAL DATA ONLY. Files whose name contains "synthetic", or that sit in a tests/
fixtures folder, are refused. Synthetic fixtures are used only by the unit
tests, through run(..., _test_mode=True), which writes to a temporary folder
and labels everything TEST FIXTURE.

LEAKAGE SAFETY
  - Split by YEAR, chronologically. The last TEST_YEARS years are a held-out
    test set, used once at the end. Rows of the same year (other crops) never
    fall on both sides.
  - Model selection uses rolling-origin validation inside the earlier
    (development) years only: each validation year is predicted from years
    before it.
  - Technology trend, feature scaling, one-hot categories and hyper-parameters
    are fitted on the training part of each split only.
  - Features come from the crop season itself (end-of-season estimate); the
    reported yield is never a feature.

Exit codes: 0 trained (or evaluated) at least one series, 3 insufficient data,
4 refused input (synthetic/fixture file or input changed during the run).
"""

from __future__ import annotations

import argparse
import csv
import datetime
import json
import os
import pickle
import platform
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import yield_data as yd  # noqa: E402
import yield_features as yf  # noqa: E402

ROOT = os.path.dirname(HERE)
DEFAULT_YIELD_DIR = os.path.join(ROOT, "data", "raw", "crop-yield")
DEFAULT_WEATHER_RAW = os.path.join(ROOT, "data", "raw")
DEFAULT_OUT = os.path.join(ROOT, "data", "derived", "yield")

LABEL = "Raichur district estimate - not a Sindhanur or field-level prediction"
STATUS = "EXPERIMENTAL - not validated, not for farmer-facing use"
TEST_LABEL = "TEST FIXTURE - SYNTHETIC DATA - NOT A REAL MODEL"
TEST_YEARS = 5
MIN_TRAIN_YEARS = 10
MIN_VAL_FOLDS = 3
MIN_USABLE_YEARS = 20          # >= MIN_TRAIN_YEARS + MIN_VAL_FOLDS + TEST_YEARS, plus margin
MIN_SAMPLES_PER_FEATURE = 10
SEED = 0
GRIDS = {
    "ridge": [{"alpha": a} for a in (1.0, 10.0, 100.0)],
    "random_forest": [{"n_estimators": 300, "max_depth": d, "min_samples_leaf": leaf}
                      for d in (2, 3) for leaf in (2, 4)],
    "xgboost": [{"n_estimators": n, "max_depth": d, "learning_rate": 0.05, "subsample": 0.8,
                 "min_child_weight": 2} for n in (100, 300) for d in (1, 2)],
}
BASELINES = ("trend_baseline", "mean_baseline", "persistence_baseline")


# ---------------------------------------------------------------- gate

def gate(series_report, rows, chosen, test_years=TEST_YEARS):
    """Reasons why a series must NOT be trained (empty list = ready)."""
    reasons = []
    if series_report["units"] != "ok":
        reasons.append("production units not verified for this crop (bales/nuts in DES)")
    n = len(rows)
    if n < MIN_USABLE_YEARS:
        reasons.append(f"only {n} usable years (need >= {MIN_USABLE_YEARS})")
    if not chosen:
        reasons.append("no available feature (a trend-only series needs no ML)")
    dev = n - test_years
    if dev < MIN_TRAIN_YEARS + MIN_VAL_FOLDS:
        reasons.append(f"too few development years for rolling validation ({dev})")
    elif chosen and dev / len(chosen) < MIN_SAMPLES_PER_FEATURE:
        reasons.append(f"{dev / len(chosen):.1f} development samples per feature (< {MIN_SAMPLES_PER_FEATURE})")
    return reasons


def feature_cap(n_rows, test_years=TEST_YEARS):
    """At most one feature per MIN_SAMPLES_PER_FEATURE development years (1..MAX_FEATURES)."""
    return max(1, min(yf.MAX_FEATURES, (n_rows - test_years) // MIN_SAMPLES_PER_FEATURE))


def prepare(yield_dir, weather_raw, requested=None, test_years=TEST_YEARS):
    """Read + validate + build features. Standard library only (no ML imports)."""
    files, records = yd.read_dir(yield_dir)
    series, dup = yd.validate(records) if records else ({}, {"exact_duplicates": 0, "merged_partial": 0, "conflicts": []})
    weather = yf.load_weather(weather_raw) if series else None
    soil = yf.load_soil(weather_raw) if series else {}
    prepared = []
    for key, rep in series.items():
        rows, feat_excluded = yf.build_rows(rep, weather, soil)
        chosen, kept, table, dropped = yf.select_features(rows, requested, feature_cap(len(rows), test_years))
        prepared.append({"key": key, "report": rep, "rows": kept, "chosen": chosen, "availability": table,
                         "feature_excluded": feat_excluded, "rows_dropped_missing_feature": dropped,
                         "gate": gate(rep, kept, chosen, test_years)})
    return files, dup, prepared


# ---------------------------------------------------------------- split + design

def chronological_split(rows, test_years=TEST_YEARS, min_train=MIN_TRAIN_YEARS):
    years = sorted({r["year"] for r in rows})
    dev, test = years[:-test_years], years[-test_years:]
    folds = [(dev[:i], dev[i]) for i in range(min_train, len(dev))]
    return dev, test, folds


class Design:
    """Everything learned from TRAINING rows only: per-series linear trend,
    one-hot categories, feature order. Applied unchanged to later rows."""

    def __init__(self, features, pooled):
        self.features, self.pooled = list(features), pooled

    def fit(self, rows):
        import numpy as np
        self.trend, self.mean, self.last = {}, {}, {}
        by = {}
        for r in rows:
            by.setdefault(r["series"], []).append(r)
        for s, rs in by.items():
            rs = sorted(rs, key=lambda r: r["year"])
            ys = np.array([r["year"] for r in rs], float)
            vs = np.array([r["yield_kg_ha"] for r in rs], float)
            self.trend[s] = tuple(float(c) for c in np.polyfit(ys, vs, 1)) if len(rs) >= 3 else (0.0, float(vs.mean()))
            self.mean[s], self.last[s] = float(vs.mean()), float(vs[-1])
        self.categories = {c: sorted({r[c] for r in rows}) for c in ("crop", "season")} if self.pooled else {}
        return self

    def trend_at(self, r):
        slope, icpt = self.trend[r["series"]]
        return slope * r["year"] + icpt

    def X(self, rows):
        import numpy as np
        out = []
        for r in rows:
            if r["series"] not in self.trend:
                raise ValueError(f"series {r['series']} has no training rows")
            row = [float(r["features"][f]) for f in self.features]
            for c, cats in self.categories.items():
                row += [1.0 if r[c] == v else 0.0 for v in cats]
            out.append(row)
        return np.array(out, float)

    def residual(self, rows):
        import numpy as np
        return np.array([r["yield_kg_ha"] - self.trend_at(r) for r in rows], float)

    def feature_names(self):
        return self.features + [f"{c}={v}" for c, cats in self.categories.items() for v in cats]


def make_model(name, params, seed=SEED):
    from sklearn.ensemble import RandomForestRegressor
    from sklearn.linear_model import Ridge
    from sklearn.pipeline import Pipeline
    from sklearn.preprocessing import StandardScaler
    from xgboost import XGBRegressor
    if name == "ridge":
        est = Ridge(**params)
    elif name == "random_forest":
        est = RandomForestRegressor(random_state=seed, n_jobs=1, **params)
    elif name == "xgboost":
        est = XGBRegressor(random_state=seed, n_jobs=1, verbosity=0, **params)
    else:
        raise ValueError(name)
    return Pipeline([("scale", StandardScaler()), ("model", est)])


def predict_split(train, test, features, pooled, name, params=None):
    """Fit on `train` rows only, predict `test` rows."""
    d = Design(features, pooled).fit(train)
    if name == "trend_baseline":
        return [d.trend_at(r) for r in test], d, None
    if name == "mean_baseline":
        return [d.mean[r["series"]] for r in test], d, None
    if name == "persistence_baseline":
        return [d.last[r["series"]] for r in test], d, None
    model = make_model(name, params).fit(d.X(train), d.residual(train))
    preds = model.predict(d.X(test))
    return [d.trend_at(r) + float(p) for r, p in zip(test, preds)], d, model


def metrics(actual, pred):
    from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
    return {"mae": round(float(mean_absolute_error(actual, pred)), 2),
            "rmse": round(float(mean_squared_error(actual, pred) ** 0.5), 2),
            "r2": round(float(r2_score(actual, pred)), 3), "n": len(actual)}


def rolling_validation(rows, folds, features, pooled, name, params=None):
    actual, pred = [], []
    for train_years, val_year in folds:
        tr = [r for r in rows if r["year"] in set(train_years)]
        va = [r for r in rows if r["year"] == val_year]
        p, _, _ = predict_split(tr, va, features, pooled, name, params)
        actual += [r["yield_kg_ha"] for r in va]
        pred += p
    return actual, pred


def evaluate(rows, features, pooled, test_years=TEST_YEARS):
    """Full workflow on one dataset. Returns (result dict, fitted best model or None)."""
    dev_years, test_yrs, folds = chronological_split(rows, test_years)
    dev = [r for r in rows if r["year"] in set(dev_years)]
    test = [r for r in rows if r["year"] in set(test_yrs)]
    val, chosen_params = {}, {}
    for b in BASELINES:
        val[b] = metrics(*rolling_validation(dev, folds, features, pooled, b))
    for name, grid in GRIDS.items():
        trials = []
        for params in grid:
            a, p = rolling_validation(dev, folds, features, pooled, name, params)
            trials.append((metrics(a, p), params))
        best = min(trials, key=lambda t: (t[0]["mae"], t[0]["rmse"]))
        val[name], chosen_params[name] = best
    tst, fitted = {}, {}
    actual = [r["yield_kg_ha"] for r in test]
    for name in (*BASELINES, *GRIDS):
        p, design, model = predict_split(dev, test, features, pooled, name, chosen_params.get(name))
        tst[name] = metrics(actual, p)
        fitted[name] = (design, model)
    base = val["trend_baseline"]
    beats = [n for n in GRIDS if val[n]["mae"] < base["mae"] and val[n]["rmse"] < base["rmse"]]
    selected = min(beats, key=lambda n: val[n]["mae"]) if beats else None  # chosen on VALIDATION, not test
    result = {
        "split": {"development_years": [dev_years[0], dev_years[-1]], "validation_years": [f[1] for f in folds],
                  "test_years": test_yrs, "first_training_window": MIN_TRAIN_YEARS},
        "features": features, "validation": val, "test": tst, "hyper_parameters": chosen_params,
        "beats_trend_baseline_on_validation": beats, "selected_model": selected,
        "note": "Selection uses validation metrics only; test metrics are reported once and not used to choose.",
    }
    return result, (selected, chosen_params.get(selected), *fitted[selected]) if selected else None


# ---------------------------------------------------------------- save

def save_model(out_dir, stem, selected, meta, test_mode):
    name, params, design, model = selected
    os.makedirs(out_dir, exist_ok=True)
    bundle = {"label": TEST_LABEL if test_mode else LABEL, "status": STATUS, "model_name": name,
              "params": params, "pipeline": model, "features": design.features,
              "feature_names": design.feature_names(), "categories": design.categories,
              "trend": design.trend, "unit": "kg/ha",
              "how_to_predict": "yield = trend[series] slope*year + intercept + pipeline.predict(X)"}
    with open(os.path.join(out_dir, stem + ".pkl"), "wb") as fh:
        pickle.dump(bundle, fh)
    info = {k: v for k, v in bundle.items() if k != "pipeline"}
    info["trend"] = {k: list(v) for k, v in design.trend.items()}
    info.update(meta)
    with open(os.path.join(out_dir, stem + ".json"), "w", encoding="utf-8") as fh:
        json.dump(info, fh, indent=1, default=str)
    return stem + ".pkl"


def versions():
    import numpy
    import sklearn
    import xgboost
    return {"python": platform.python_version(), "numpy": numpy.__version__,
            "scikit-learn": sklearn.__version__, "xgboost": xgboost.__version__}


# ---------------------------------------------------------------- main

def run(yield_dir=DEFAULT_YIELD_DIR, weather_raw=DEFAULT_WEATHER_RAW, out=DEFAULT_OUT, pooled=False,
        features=None, test_years=TEST_YEARS, _test_mode=False):
    files, dup, prepared = prepare(yield_dir, weather_raw, features, test_years)
    synthetic = [f["file"] for f in files if f["synthetic_name"]] + \
        ([yield_dir] if yd.is_synthetic_name(yield_dir + os.sep) else [])
    if _test_mode:
        data_dir = os.path.normcase(os.path.abspath(os.path.join(ROOT, "data")))
        if os.path.normcase(os.path.abspath(out)).startswith(data_dir):
            raise RuntimeError("test mode must not write into data/")
    elif synthetic:
        print(f"REFUSED: synthetic or test-fixture input {synthetic}. Real training uses real files only.")
        return 4
    label = TEST_LABEL if _test_mode else LABEL
    os.makedirs(out, exist_ok=True)
    summary = {"generated_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
               "label": label, "status": STATUS, "files": [{k: f[k] for k in ("file", "sha256", "rows", "layout")} for f in files],
               "duplicates": dup, "mode": "pooled" if pooled else "per series", "series": []}
    for p in prepared:
        summary["series"].append({"series": "|".join(p["key"]), "n_usable": len(p["rows"]),
                                  "features": p["chosen"], "gate": p["gate"] or "ready",
                                  "feature_excluded_years": p["feature_excluded"]})
    ready = [p for p in prepared if not p["gate"]]
    print(f"[{label}] files {len(files)} | series {len(prepared)} | ready {len(ready)}")
    for s in summary["series"]:
        print(f"  {s['series']:40s} usable {s['n_usable']:3d}  {s['gate'] if s['gate'] == 'ready' else 'NOT READY: ' + '; '.join(s['gate'])}")
    if not ready:
        summary["result"] = "INSUFFICIENT DATA - no model trained"
        _write(out, summary)
        print("INSUFFICIENT DATA - no model trained. Nothing was fabricated.")
        return 3

    hashes = {f["file"]: f["sha256"] for f in files}
    datasets = []
    if pooled:
        common = [f for f in yf.PRIORITY if all(f in p["chosen"] for p in ready)][:yf.MAX_FEATURES]
        rows = [r for p in ready for r in p["rows"]]
        datasets.append(("pooled", rows, common))
    else:
        datasets += [("_".join(p["key"]), p["rows"], p["chosen"]) for p in ready]
    summary["results"] = []
    meta_base = {"inputs": summary["files"], "versions": versions(), "seed": SEED, "generated_utc": summary["generated_utc"],
                 "config": {"test_years": test_years, "min_train_years": MIN_TRAIN_YEARS, "grids": GRIDS}}
    for stem, rows, feats in datasets:
        if not feats:
            summary["results"].append({"dataset": stem, "skipped": "no common features"})
            continue
        result, selected = evaluate(rows, feats, pooled, test_years)
        result.update({"dataset": stem, "label": label, "n_rows": len(rows), "saved_model": None})
        if selected:
            result["saved_model"] = save_model(os.path.join(out, "models"), f"yield_{stem}", selected,
                                               {**meta_base, "evaluation": result}, _test_mode)
        summary["results"].append(result)
        _print_result(result)
    for f in files:  # originals must be unchanged at the end of the run
        if yd.sha256(os.path.join(yield_dir, f["file"])) != hashes[f["file"]]:
            print(f"ABORT: {f['file']} changed during the run")
            return 4
    summary["result"] = f"{sum(1 for r in summary['results'] if r.get('saved_model'))} model(s) saved"
    _write(out, summary)
    return 0


def _write(out, summary):
    with open(os.path.join(out, "yield_training_summary.json"), "w", encoding="utf-8") as fh:
        json.dump(summary, fh, indent=1, default=str)


def _print_result(r):
    print(f"\n{r['dataset']}  [{r['label']}]  features: {r['features']}")
    print(f"  dev {r['split']['development_years']}  validation years {len(r['split']['validation_years'])}  test {r['split']['test_years']}")
    print(f"  {'model':22s} {'val MAE':>8s} {'val RMSE':>9s} {'val R2':>7s} | {'test MAE':>8s} {'test RMSE':>9s} {'test R2':>7s}")
    for name in r["validation"]:
        v, t = r["validation"][name], r["test"][name]
        print(f"  {name:22s} {v['mae']:8.1f} {v['rmse']:9.1f} {v['r2']:7.3f} | {t['mae']:8.1f} {t['rmse']:9.1f} {t['r2']:7.3f}")
    print(f"  beats trend baseline (validation): {r['beats_trend_baseline_on_validation'] or 'none'}"
          f" | selected: {r['selected_model']} | saved: {r['saved_model']}")


def main(argv=None):
    ap = argparse.ArgumentParser(description="Train Raichur district yield models on REAL data only.")
    ap.add_argument("--yield-dir", default=DEFAULT_YIELD_DIR)
    ap.add_argument("--weather-raw", default=DEFAULT_WEATHER_RAW)
    ap.add_argument("--out", default=DEFAULT_OUT)
    ap.add_argument("--pooled", action="store_true", help="one model across all ready series")
    ap.add_argument("--features", nargs="+", help=f"feature priority override, from {yf.PRIORITY}")
    ap.add_argument("--test-years", type=int, default=TEST_YEARS)
    a = ap.parse_args(argv)
    return run(a.yield_dir, a.weather_raw, a.out, a.pooled, a.features, a.test_years)


if __name__ == "__main__":
    sys.exit(main())
