# SYNTHETIC test fixtures — NOT real crop statistics

Every number in these files is invented, for testing the yield pipeline's
reading and validation code only (layout detection, district filtering,
duplicates, units, missing values, outliers). They are not observations,
must never be used for model training, and say nothing about Raichur or
Sindhanur yields. `train_yield_model.py` refuses any file whose name
contains "synthetic" or that lives in a tests/fixtures folder.
