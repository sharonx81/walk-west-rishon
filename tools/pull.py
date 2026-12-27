import pyarrow.dataset as ds, pyarrow.compute as pc, pyarrow.parquet as pq, pyarrow.fs as fs, os, time
os.makedirs("raw",exist_ok=True)
fs.initialize_s3(fs.S3LogLevel.Fatal, num_event_loop_threads=1)
s3=fs.S3FileSystem(anonymous=True,region="us-west-2",proxy_options=os.environ.get("HTTPS_PROXY"),tls_ca_file_path=os.environ.get("SSL_CERT_FILE",""))
R="overturemaps-us-west-2/release/2026-12-16.0/"
x0,x1,y0,y1=34.725,34.80,31.945,32.01
f=(pc.field("bbox","xmin")<x1)&(pc.field("bbox","xmax")>x0)&(pc.field("bbox","ymin")<y1)&(pc.field("bbox","ymax")>y0)
for th,ty in [("divisions","division"),("base","land_use"),("base","water"),("base","infrastructure"),("base","land"),("transportation","segment"),("places","place"),("buildings","building_part"),("buildings","building")]:
    t=time.time()
    if os.path.exists(f"raw/{ty}.parquet"): continue
    try:
        d=ds.dataset(R+f"theme={th}/type={ty}/",filesystem=s3)
        tb=d.to_table(filter=f); pq.write_table(tb,f"raw/{ty}.parquet"); print(ty,tb.num_rows,round(time.time()-t),flush=True)
    except Exception as e: print(ty,"ERR",str(e)[:300],flush=True)
