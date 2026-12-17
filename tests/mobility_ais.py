"""AIS decoder for the Kystverket stream: known reference messages, checksum and bounds."""
import importlib.util,pathlib,sys
p=pathlib.Path(__file__).resolve().parent.parent/"scripts"/"update_mobility.py"
sp=importlib.util.spec_from_file_location("mob",p);m=importlib.util.module_from_spec(sp);sp.loader.exec_module(m)
a=m.decode_position("!AIVDM,1,1,,B,177KQJ5000G?tO`K>RA1wUbN0TKH,0*5C")
assert a[0]==477553000 and abs(a[1]+122.3458)<1e-3 and abs(a[2]-47.5828)<1e-3 and a[4]==51.0,a
b=m.decode_position("!AIVDM,1,1,,A,B52K>;h00Fc>jpUlNV@ikwpUoP06,0*4C")
assert b[0]==338087471 and abs(b[1]+74.0721)<1e-3 and abs(b[2]-40.6845)<1e-3,b
assert m.decode_position("!AIVDM,1,1,,B,177KQJ5000G?tO`K>RA1wUbN0TKH,0*5D") is None,"bad checksum rejected"
assert m.decode_position("!AIVDM,2,1,3,B,55P5TL01VIaAL@7WKO@mBplU@<PDhh000000001S;AJ::4A80?4i@E53,0*3E") is None,"multi-fragment ignored"
t=m.decode_position("\\s:2573345,c:1766000000*0B\\!AIVDM,1,1,,B,177KQJ5000G?tO`K>RA1wUbN0TKH,0*5C")
assert t[5]==1766000000,t
assert m.decode_position("garbage") is None
print("mobility ais ok")
