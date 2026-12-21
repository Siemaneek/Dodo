import struct
def read_grle(path):
    d=open(path,'rb').read(); assert d[:4]==b'GRLE'
    w=struct.unpack('<H',d[6:8])[0]*256; h=struct.unpack('<H',d[10:12])[0]*256
    size=struct.unpack('<I',d[17:21])[0]; p=21; end=p+size
    out=bytearray(); prev=-1
    while p<end and len(out)<w*h:
        b=d[p]; p+=1; out.append(b)
        if b==prev:
            n=0
            while True:
                c=d[p]; p+=1; n+=c
                if c!=255: break
            out.extend(bytes([b])*n); prev=-1
        else: prev=b
    return w,h,bytes(out[:w*h])
