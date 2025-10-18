const fileInput = document.getElementById('fileInput');
const dropZone = document.getElementById('dropZone');
const previewSection = document.getElementById('previewSection');
const previewImage = document.getElementById('previewImage');
const resultsSection = document.getElementById('resultsSection');
const loadingOverlay = document.getElementById('loadingOverlay');

let selectedFile = null;

fileInput.addEventListener('change', handleFileSelect);

dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('drop-zone-active');
});

dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('drop-zone-active');
});

dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drop-zone-active');

    const files = e.dataTransfer.files;
    if (files.length > 0) {
        handleFile(files[0]);
    }
});

function handleFileSelect(e) {
    const file = e.target.files[0];
    if (file) {
        handleFile(file);
    }
}

function handleFile(file) {
    if (!file.type.startsWith('image/')) {
        alert('Please select an image file');
        return;
    }

    selectedFile = file;

    const reader = new FileReader();
    reader.onload = (e) => {
        previewImage.src = e.target.result;
        dropZone.style.display = 'none';
        previewSection.style.display = 'block';

        classifyImage();
    };
    reader.readAsDataURL(file);
}

function resetUpload() {
    selectedFile = null;
    fileInput.value = '';
    dropZone.style.display = 'flex';
    previewSection.style.display = 'none';
    resultsSection.style.display = 'none';
}

async function classifyImage() {
    if (!selectedFile) return;

    loadingOverlay.style.display = 'flex';

    const formData = new FormData();
    formData.append('image', selectedFile);

    try {
        const response = await fetch('/predict', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            throw new Error('Prediction failed');
        }

        const result = await response.json();
        displayResults(result);
    } catch (error) {
        alert('Error: ' + error.message);
        console.error('Prediction error:', error);
    } finally {
        loadingOverlay.style.display = 'none';
    }
}

function displayResults(result) {
    document.getElementById('predictedClass').textContent = result.class_name;
    document.getElementById('classCode').textContent = result.class_code;

    const confidencePercent = (result.confidence * 100).toFixed(1);
    document.getElementById('confidenceValue').textContent = confidencePercent + '%';
    document.getElementById('confidenceFill').style.width = confidencePercent + '%';

    const predictionsList = document.getElementById('predictionsList');
    predictionsList.innerHTML = '';

    result.all_predictions.forEach((pred, index) => {
        const item = document.createElement('div');
        item.className = 'prediction-item';

        const rank = index + 1;
        let rankClass = '';
        if (rank === 1) rankClass = 'rank-1';
        else if (rank === 2) rankClass = 'rank-2';
        else if (rank === 3) rankClass = 'rank-3';
        else rankClass = 'rank-default';

        item.innerHTML = `
            <span class="prediction-name">
                <span class="rank-badge ${rankClass}">${rank}</span>
                ${pred[0]}
            </span>
            <span class="prediction-confidence">${(pred[1] * 100).toFixed(1)}%</span>
        `;

        predictionsList.appendChild(item);
    });

    const statusBadge = document.getElementById('statusBadge');
    statusBadge.innerHTML = '<i class="fas fa-check-circle"></i> Complete';

    resultsSection.style.display = 'flex';

    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
