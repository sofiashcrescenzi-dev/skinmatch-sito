# voce.py <segreti.env> <voice_id> <out.mp3> <testo> [stabilita]
# ElevenLabs v3 con i tempi: scrive out.mp3 e out.json (parole con inizio e fine). La chiave non si stampa.
import sys, os, json, base64, urllib.request, re
env, vid, out, testo = sys.argv[1:5]
stab = float(sys.argv[5]) if len(sys.argv) > 5 else 0.5
k = None
for l in open(os.path.expanduser(env)):
    if l.startswith('ELEVENLABS_API_KEY='): k = l.split('=', 1)[1].strip().strip('"').strip("'")
body = json.dumps({'text': testo, 'model_id': 'eleven_v3', 'language_code': 'it',
                   'voice_settings': {'stability': stab, 'similarity_boost': 0.75}}).encode()
r = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{vid}/with-timestamps?output_format=mp3_44100_192',
                           data=body, headers={'xi-api-key': k, 'content-type': 'application/json'})
j = json.load(urllib.request.urlopen(r))
open(out, 'wb').write(base64.b64decode(j['audio_base64']))
al = j.get('normalized_alignment') or j['alignment']
ch, s, e = al['characters'], al['character_start_times_seconds'], al['character_end_times_seconds']
txt = ''.join(ch)
parole = []
for m in re.finditer(r'\[[^\]]*\]|\S+', txt):
    if m.group().startswith('['): continue
    parole.append({'w': m.group(), 's': round(s[m.start()], 3), 'e': round(e[m.end() - 1], 3)})
json.dump({'testo': testo, 'durata': round(e[-1], 3), 'parole': parole}, open(out.replace('.mp3', '.json'), 'w'), ensure_ascii=False, indent=1)
print('caratteri', len(testo), 'durata', round(e[-1], 2))
