import io

try:
    import face_recognition
except ImportError:  # facial backend optional in dev/test (see requirements.txt note)
    face_recognition = None


def extract_encoding(image_bytes):
    """Return the 128-float encoding of the first face, or None.

    None means: no detectable face or an undecodable image. Callers should
    treat None as a rejected registration. Raises RuntimeError if the facial
    backend is not installed (a deployment misconfiguration, not a bad photo).
    """
    if face_recognition is None:
        raise RuntimeError(
            "Facial backend not installed. Run: pip install face_recognition"
        )
    try:
        image = face_recognition.load_image_file(io.BytesIO(image_bytes))
        encodings = face_recognition.face_encodings(image)
    except Exception:
        return None
    if not encodings:
        return None
    return [float(x) for x in encodings[0]]
