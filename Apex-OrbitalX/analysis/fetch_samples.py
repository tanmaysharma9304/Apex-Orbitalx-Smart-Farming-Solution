"""Download helper: limited retries, long timeout, provenance manifest. stdlib only."""
import sys,json,time,hashlib,os,urllib.request,urllib.error,datetime
R=sys.argv[1]; MAN=os.path.join(R,'MANIFEST.json')
def manifest_add(entry):
    m=json.load(open(MAN)) if os.path.exists(MAN) else []
    m=[e for e in m if e['file']!=entry['file']]+[entry]
    json.dump(m,open(MAN,'w'),indent=1)
def get(url,dest,meta,timeout=240,tries=3,pause=15):
    for a in range(1,tries+1):
        t0=time.time()
        try:
            req=urllib.request.Request(url,headers={'User-Agent':'apex-dataset-inspection/0.1','Accept':'application/json'})
            with urllib.request.urlopen(req,timeout=timeout) as r: body=r.read()
            os.makedirs(os.path.dirname(dest),exist_ok=True); open(dest,'wb').write(body)
            manifest_add(dict(file=os.path.relpath(dest,R).replace('\\','/'),url=url,
              retrieved_utc=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),
              bytes=len(body),sha256=hashlib.sha256(body).hexdigest(),**meta))
            print(f'OK {dest} {len(body)}B {time.time()-t0:.0f}s try{a}',flush=True); return True
        except Exception as e:
            print(f'FAIL try{a} {type(e).__name__}: {str(e)[:120]} ({time.time()-t0:.0f}s) {url[:90]}',flush=True)
            if a<tries: time.sleep(pause*a)
    return False
SOIL_META=dict(source='ISRIC SoilGrids 2.0 REST API (beta)',licence='CC BY 4.0',resolution='250 m grid, modelled (digital soil mapping), NOT field-measured',
  units='mapped integers; divide by d_factor in the file (e.g. phh2o/10 = pH, soc/10 = g/kg, nitrogen/100 = g/kg, clay/sand/silt/10 = %, cec/10 = cmol(c)/kg, bdod/100 = kg/dm3, cfvo/10 = vol%)')
what=sys.argv[2]
if what=='soil':
    props='&'.join('property='+p for p in ['phh2o','soc','nitrogen','clay','sand','silt','cec','bdod','cfvo'])
    deps='&'.join('depth='+d for d in ['0-5cm','5-15cm','15-30cm','30-60cm'])
    for lat,lon in [(15.72,76.70),(15.82,76.82),(15.70,76.82)]:
        url=f'https://rest.isric.org/soilgrids/v2.0/properties/query?lon={lon}&lat={lat}&{props}&{deps}&value=mean&value=Q0.05&value=Q0.95'
        get(url,os.path.join(R,'soilgrids',f'point_{lat}_{lon}.json'),dict(SOIL_META,point=[lat,lon]),timeout=180,tries=3,pause=20)
        time.sleep(15)
if what=='modis':
    lat,lon=float(sys.argv[3]),float(sys.argv[4]); years=sys.argv[5].split(',')
    META=dict(source='NASA LP DAAC MOD13Q1 v061 via ORNL DAAC MODIS Web Service',licence='NASA EOSDIS open data (no restrictions; citation requested)',
      resolution='250 m pixels, 16-day composites; 3x3 km window (kmAboveBelow=1,kmLeftRight=1)',point=[lat,lon],
      units='NDVI/EVI scaled by 10000 (valid -2000..10000, fill -3000); pixel_reliability 0=good,1=marginal,2=snow,3=cloudy,-1=fill',
      note='Vegetation indicator only; NOT a disease diagnosis')
    for y in years:
        for band in ['250m_16_days_NDVI','250m_16_days_EVI','250m_16_days_pixel_reliability']:
            for s,e in [('001','145'),('161','305'),('321','365')]:
                url=(f'https://modis.ornl.gov/rst/api/v1/MOD13Q1/subset?latitude={lat}&longitude={lon}&band={band}'
                     f'&startDate=A{y}{s}&endDate=A{y}{e}&kmAboveBelow=1&kmLeftRight=1')
                ok=get(url,os.path.join(R,'modis-ndvi',f'MOD13Q1_{band}_{y}_{s}-{e}.json'),META,timeout=200,tries=2,pause=20)
                if not ok and band=='250m_16_days_NDVI' and s=='001': print('MODIS unreachable, stopping',flush=True); sys.exit(1)
