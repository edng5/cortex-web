# Logo Quiz's pictures, from the folder fetch-logos.mjs filled: the ones that show only the symbol,
# with the brand's name cropped off where it's written beside it. Files get names that say nothing.
#   python scripts/brainstack/pick-logos.py <folder>
import hashlib, json, os, sys, uuid
from PIL import Image

src = sys.argv[1]
notes = json.load(open(os.path.join(src, 'logos.json'), encoding='utf-8'))
# brand: which file, and the part to keep (left, top, right, bottom)
KEEP = {
    'Apple': 0, 'Microsoft': 0, 'Google': 1, 'Mastercard': 1, 'Target': 1, 'Adidas': (0, 0, 0, 1, .56), 'Nike': 0, 'Under Armour': (0, 0, 0, 1, .74), 'Reebok': (0, 0, .50, 1, 1),
    'Audi': 0, 'Mercedes-Benz': 1, 'Mitsubishi': 0, 'Volkswagen': 0, 'Toyota': (0, 0, 0, .27, 1), 'Honda': (0, 0, 0, 1, .82), 'Hyundai': (0, 0, 0, .27, 1), 'Tesla': 0, 'Renault': 0, 'Citroën': (0, 0, 0, 1, .74), 'Opel': 0, 'Mazda': (2, 0, 0, 1, .74),
    'Twitter': 0, 'Facebook': 1, 'Instagram': 1, 'YouTube': 0, 'Spotify': 0, 'WhatsApp': 0, 'LinkedIn': 0, 'Pinterest': 0, 'TikTok': 0, 'Skype': 0, 'Telegram': 1, 'Dropbox': 0, 'Slack': 0, 'Airbnb': (0, 0, 0, .28, 1), 'Twitch': 0,
    'Android': 0, 'Bluetooth': 0, 'Firefox': 1, 'Chrome': 0, 'Microsoft Edge': 0, 'Windows': 1, 'Linux': 0, 'Netflix': 0, 'NBC': 1, "McDonald's": 0, 'Pepsi': (0, 0, 0, 1, .74), 'Olympic Games': 0,
    'PlayStation': 0, 'Xbox': 0, 'Nintendo Switch': (1, 0, 0, 1, .64), 'Steam': 0, 'Atari': (1, 0, 0, 1, .60), 'Unity': (0, 0, 0, .33, 1), 'GitHub': 1, 'Versace': (1, 0, 0, 1, .62), 'Bitcoin': 0, 'PayPal': 1, 'Deutsche Bank': 0, 'HSBC': (0, 0, 0, .54, 1),
    'Amazon': 0, 'Gmail': 0, 'Google Drive': 0, 'Google Maps': 0, 'Lufthansa': (0, 0, 0, .2, 1), 'Python': 0, 'Wikipedia': 0
}
out = []
for brand, pick in KEEP.items():
    k, *box = pick if isinstance(pick, tuple) else (pick,)
    c = notes[brand]['c'][k]
    im = Image.open(os.path.join(src, c['f'])).convert('RGBA')
    if box:
        im = im.crop((int(box[0] * im.width), int(box[1] * im.height), int(box[2] * im.width), int(box[3] * im.height)))
    edge = im.getchannel('A').getbbox()
    if edge: im = im.crop(edge)
    s = min(360 / max(im.size), 3)
    im = im.resize((max(1, int(im.width * s)), max(1, int(im.height * s))), Image.LANCZOS)
    page = Image.new('RGB', im.size, (245, 246, 248))
    page.paste(im, (0, 0), im)
    i = 'l' + hashlib.sha256((brand + str(uuid.uuid4())).encode()).hexdigest()[:10]
    page.save(f'data/brainstack/pics/{i}.jpg', quality=90)
    out.append({'id': i, 'name': brand.replace("'", '’'), 'kind': notes[brand]['kind'], 'lic': c['lic'], 'page': c['page']})
json.dump(out, open('src/lib/server/brainstack/data/logos.json', 'w', encoding='utf-8'), ensure_ascii=False, indent='\t')
print(len(out), 'logos')
