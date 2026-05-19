import easyocr

reader = easyocr.Reader(['ko', 'en'])

def extract_text(image_path):

    results = reader.readtext(image_path)

    texts = []

    for r in results:
        texts.append(r[1])

    return " ".join(texts)