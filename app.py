from flask import Flask, request, jsonify, render_template
import numpy as np
from PIL import Image
import tensorflow as tf
from pathlib import Path
import io
import base64
import traceback

app = Flask(__name__)

model_rgb = None
reverse_mapping_rgb = None
classes = None

def load_model():
    global model_rgb, reverse_mapping_rgb, classes

    classes = {
        10: 'Trees',
        20: 'Shrubland',
        30: 'Grassland',
        40: 'Cropland',
        50: 'Built-up',
        60: 'Bare / sparse vegetation',
        70: 'Snow and ice',
        80: 'Permanent water bodies',
        90: 'Herbaceous wetland',
        95: 'Mangroves'
    }

    model_path = Path('models/model_rgb.h5')
    if model_path.exists():
        print(f"Loading model from {model_path}")
        model_rgb = tf.keras.models.load_model(str(model_path))
        print("Model loaded successfully")

        mapping_path = Path('models/reverse_mapping_rgb.npy')
        if mapping_path.exists():
            reverse_mapping_rgb = np.load(str(mapping_path), allow_pickle=True).item()
            print(f"Loaded reverse mapping: {reverse_mapping_rgb}")
        else:
            label_to_idx = {label: idx for idx, label in enumerate(sorted(classes.keys()))}
            reverse_mapping_rgb = {idx: label for label, idx in label_to_idx.items()}
            print(f"Created reverse mapping: {reverse_mapping_rgb}")
    else:
        print("ERROR: Model not found. Please train the model first by running the notebook.")

def classify_image(image_bytes):
    if model_rgb is None:
        raise ValueError("Model not loaded. Please train and save the model first.")

    if reverse_mapping_rgb is None:
        raise ValueError("Reverse mapping not loaded.")

    img = Image.open(io.BytesIO(image_bytes)).convert('RGB')
    img_resized = img.resize((64, 64))
    img_array = np.array(img_resized).astype('float32') / 255.0
    img_input = img_array.reshape(1, 64, 64, 3)

    pred_probs = model_rgb.predict(img_input, verbose=0)[0]
    pred_class_idx = np.argmax(pred_probs)
    pred_class_code = reverse_mapping_rgb[pred_class_idx]
    pred_class_name = classes[pred_class_code]
    confidence = pred_probs[pred_class_idx]

    all_idx = np.argsort(pred_probs)[::-1]
    all_predictions = [(classes[reverse_mapping_rgb[idx]], float(pred_probs[idx])) for idx in all_idx]

    img_base64 = base64.b64encode(image_bytes).decode('utf-8')

    return {
        'class_name': pred_class_name,
        'class_code': int(pred_class_code),
        'confidence': float(confidence),
        'all_predictions': all_predictions,
        'image': img_base64
    }

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/predict', methods=['POST'])
def predict():
    if 'image' not in request.files:
        return jsonify({'error': 'No image provided'}), 400

    file = request.files['image']
    if file.filename == '':
        return jsonify({'error': 'Empty filename'}), 400

    try:
        image_bytes = file.read()
        result = classify_image(image_bytes)
        return jsonify(result)
    except Exception as e:
        error_details = traceback.format_exc()
        print(f"Prediction error: {error_details}")
        return jsonify({'error': str(e), 'details': error_details}), 500

if __name__ == '__main__':
    load_model()
    print(f"Model loaded: {model_rgb is not None}")
    print(f"Reverse mapping loaded: {reverse_mapping_rgb is not None}")
    app.run(debug=True, port=5000)
