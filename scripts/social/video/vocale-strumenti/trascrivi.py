import sys
from faster_whisper import WhisperModel
m=WhisperModel('small',device='cpu',compute_type='int8')
for f in sys.argv[1:]:
    segs,_=m.transcribe(f,language='it',word_timestamps=True)
    ws=[(w.word.strip(),round(w.start,2),round(w.end,2),round(w.probability,2)) for s in segs for w in s.words]
    print(f.split('/')[-2]+'/'+f.split('/')[-1],'|',' '.join(w[0] for w in ws)); print('   bassi:', [w for w in ws if w[3]<0.6], flush=True)
