// E-HAPLOS PROJECT JavaScript Logic
// Medical Device Simulation with FSR and EIS sensors

class EHaplosDevice {
    constructor() {
        // State variables
        this.isConnected = false;
        this.isCalibrating = false;
        this.isConnecting = false;
        this.frequencyIndex = 0;
        this.sweepInterval = null;
        this.calibrationTimeout = null;
        
        // Frequency values as specified
        this.frequencies = [100000.0, 125892.0, 158489.0, 199526.0, 251188.0, 316228.0, 398107.0, 501187.0];
        
        // Chart instance
        this.chart = null;
        this.chartData = [];
        
        // DOM elements
        this.initializeElements();
        this.initializeChart();
        this.setupEventListeners();
        
        // Initialize display
        this.resetDisplay();
    }

    initializeElements() {
        // Button elements
        this.connectionBtn = document.getElementById('connectionBtn');
        this.btnText = this.connectionBtn.querySelector('.btn-text');
        
        // Status indicators
        this.bluetoothStatus = document.getElementById('bluetoothStatus');
        this.fsrStatus = document.getElementById('fsrStatus');
        this.eisStatus = document.getElementById('eisStatus');
        
        // Data display elements
        this.fsr1Value = document.getElementById('fsr1Value');
        this.fsr2Value = document.getElementById('fsr2Value');
        this.totalPressure = document.getElementById('totalPressure');
        this.zRealValue = document.getElementById('zRealValue');
        this.zImaginaryValue = document.getElementById('zImaginaryValue');
        this.magnitudeValue = document.getElementById('magnitudeValue');
        
        // Diagnosis element
        this.diagnosisText = document.getElementById('diagnosisText');
        
        // Patient info (optional for future use)
        this.patientName = document.getElementById('patientName');
        this.patientAge = document.getElementById('patientAge');
    }

    initializeChart() {
        const ctx = document.getElementById('impedanceChart').getContext('2d');
        
        this.chart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [{
                    label: 'Impedance Magnitude (Ohms)',
                    data: [],
                    borderColor: '#2196f3',
                    backgroundColor: 'rgba(33, 150, 243, 0.1)',
                    borderWidth: 2,
                    pointRadius: 4,
                    pointBackgroundColor: '#2196f3',
                    pointBorderColor: '#ffffff',
                    pointBorderWidth: 2,
                    tension: 0.1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    x: {
                        title: {
                            display: true,
                            text: 'Frequency (Hz)',
                            color: '#e0e0e0'
                        },
                        ticks: {
                            color: '#b0b0b0'
                        },
                        grid: {
                            color: '#333333'
                        }
                    },
                    y: {
                        title: {
                            display: true,
                            text: 'Magnitude (Ohms)',
                            color: '#e0e0e0'
                        },
                        ticks: {
                            color: '#b0b0b0'
                        },
                        grid: {
                            color: '#333333'
                        },
                        min: 0,
                        max: 5500
                    }
                },
                plugins: {
                    legend: {
                        labels: {
                            color: '#e0e0e0'
                        }
                    },
                    tooltip: {
                        backgroundColor: '#1e1e1e',
                        titleColor: '#e0e0e0',
                        bodyColor: '#e0e0e0',
                        borderColor: '#333333',
                        borderWidth: 1
                    }
                }
            }
        });
    }

    setupEventListeners() {
        this.connectionBtn.addEventListener('click', () => this.handleConnection());
    }

    async handleConnection() {
        if (!this.isConnected) {
            await this.connectDevice();
        } else {
            this.disconnectDevice();
        }
    }

    async connectDevice() {
        this.isConnecting = true;
        this.updateConnectionButton();
        
        // Simulate connection delay
        await this.delay(2000);
        
        this.isConnected = true;
        this.isConnecting = false;
        this.isCalibrating = true;
        
        // Update status indicators
        this.setStatusIndicator(this.bluetoothStatus, 'success');
        this.setStatusIndicator(this.eisStatus, 'warning');
        
        this.updateConnectionButton();
        this.updateDiagnosis();
        
        // Start calibration phase (5 seconds)
        this.calibrationTimeout = setTimeout(() => {
            this.isCalibrating = false;
            this.setStatusIndicator(this.eisStatus, 'success');
            this.updateDiagnosis();
            this.startFrequencySweep();
        }, 5000);
    }

    disconnectDevice() {
        this.isConnected = false;
        this.isCalibrating = false;
        
        // Clear intervals and timeouts
        if (this.sweepInterval) {
            clearInterval(this.sweepInterval);
            this.sweepInterval = null;
        }
        
        if (this.calibrationTimeout) {
            clearTimeout(this.calibrationTimeout);
            this.calibrationTimeout = null;
        }
        
        // Reset all status indicators
        this.setStatusIndicator(this.bluetoothStatus, 'inactive');
        this.setStatusIndicator(this.fsrStatus, 'inactive');
        this.setStatusIndicator(this.eisStatus, 'inactive');
        
        this.resetDisplay();
        this.updateConnectionButton();
        this.updateDiagnosis();
    }

    startFrequencySweep() {
        if (!this.isConnected || this.isCalibrating) return;
        
        this.frequencyIndex = 0;
        this.chartData = [];
        this.chart.data.labels = [];
        this.chart.data.datasets[0].data = [];
        this.chart.update();
        
        this.sweepInterval = setInterval(() => {
            this.performFrequencyStep();
        }, 200);
    }

    performFrequencyStep() {
        if (!this.isConnected || this.isCalibrating) return;
        
        // Reset sweep if we've completed all frequencies
        if (this.frequencyIndex >= this.frequencies.length) {
            this.frequencyIndex = 0;
            this.chartData = [];
            this.chart.data.labels = [];
            this.chart.data.datasets[0].data = [];
        }
        
        const currentFreq = this.frequencies[this.frequencyIndex];
        
        // Generate EIS data
        const eisData = this.generateEISData(currentFreq);
        
        // Generate FSR data
        const fsrData = this.generateFSRData();
        
        // Update displays
        this.updateSensorDisplays(fsrData, eisData);
        
        // Update chart
        this.updateChart(currentFreq, eisData.magnitude);
        
        // Update status based on pressure
        this.updateSensorStatus(fsrData.total);
        
        // Update diagnosis
        this.updateDiagnosis(eisData.magnitude, fsrData.total);
        
        this.frequencyIndex++;
    }

    generateEISData(frequency) {
        // Generate impedance values up to 5000 ohms
        const baseImpedance = 2000 + Math.random() * 3000; // Range: 2000-5000 ohms
        const frequencyFactor = Math.log10(frequency) / 6; // Adjusted for new frequency range
        
        const zReal = baseImpedance * (1 - frequencyFactor * 0.5) + (Math.random() - 0.5) * 200;
        const zImaginary = baseImpedance * frequencyFactor * 0.6 + (Math.random() - 0.5) * 150;
        const magnitude = Math.sqrt(zReal * zReal + zImaginary * zImaginary);

        return {
            zReal: Math.max(0, zReal).toFixed(2),
            zImaginary: Math.max(0, zImaginary).toFixed(2),
            magnitude: magnitude.toFixed(2)
        };
    }

    generateFSRData() {
        const fsr1 = Math.random() * 50 + 10; // 10-60 grams
        const fsr2 = Math.random() * 50 + 10; // 10-60 grams
        const total = (fsr1 + fsr2) / 1000; // Convert to kg

        return {
            fsr1: fsr1.toFixed(1),
            fsr2: fsr2.toFixed(1),
            total: total.toFixed(3)
        };
    }

    updateSensorDisplays(fsrData, eisData) {
        this.fsr1Value.textContent = fsrData.fsr1;
        this.fsr2Value.textContent = fsrData.fsr2;
        this.totalPressure.textContent = fsrData.total;
        this.zRealValue.textContent = eisData.zReal;
        this.zImaginaryValue.textContent = eisData.zImaginary;
        this.magnitudeValue.textContent = eisData.magnitude;
    }

    updateChart(frequency, magnitude) {
        this.chart.data.labels.push(frequency.toLocaleString());
        this.chart.data.datasets[0].data.push(parseFloat(magnitude));
        this.chart.update('none'); // No animation for real-time updates
    }

    updateSensorStatus(totalPressure) {
        const pressureKg = parseFloat(totalPressure);
        
        if (pressureKg >= 0.020) {
            this.setStatusIndicator(this.fsrStatus, 'success');
            this.setStatusIndicator(this.eisStatus, 'success');
        } else {
            this.setStatusIndicator(this.fsrStatus, 'error');
            this.setStatusIndicator(this.eisStatus, 'error');
        }
    }

    updateDiagnosis(magnitude = null, totalPressure = null) {
        let diagnosisText;
        
        if (!this.isConnected) {
            diagnosisText = "Device not connected. Please connect E-HAPLOS device to begin analysis.";
        } else if (this.isCalibrating) {
            diagnosisText = "EIS is calibrating in the air...";
        } else if (totalPressure && parseFloat(totalPressure) < 0.020) {
            diagnosisText = "Insufficient contact pressure. Please ensure proper sensor contact.";
        } else if (magnitude) {
            const mag = parseFloat(magnitude);
            if (mag < 2500) {
                diagnosisText = "Normal soft tissue detected. Impedance values within expected range.";
            } else if (mag > 4000) {
                diagnosisText = "Possible dense mass detected. Higher impedance values observed. Further evaluation recommended.";
            } else {
                diagnosisText = "Tissue analysis in progress. Impedance values being evaluated.";
            }
        } else {
            diagnosisText = "Device connected. Waiting for sensor data...";
        }
        
        this.diagnosisText.textContent = diagnosisText;
    }

    updateConnectionButton() {
        if (this.isConnecting) {
            this.btnText.textContent = "Connecting...";
            this.connectionBtn.disabled = true;
            this.connectionBtn.classList.add('pulse');
        } else if (this.isConnected) {
            this.btnText.textContent = "Disconnect Device";
            this.connectionBtn.disabled = false;
            this.connectionBtn.classList.remove('pulse');
        } else {
            this.btnText.textContent = "Connect E-HAPLOS Device";
            this.connectionBtn.disabled = false;
            this.connectionBtn.classList.remove('pulse');
        }
    }

    setStatusIndicator(element, status) {
        // Remove all status classes
        element.classList.remove('status-inactive', 'status-success', 'status-error', 'status-warning');
        // Add the new status class
        element.classList.add(`status-${status}`);
    }

    resetDisplay() {
        // Reset sensor values
        this.fsr1Value.textContent = "--";
        this.fsr2Value.textContent = "--";
        this.totalPressure.textContent = "--";
        this.zRealValue.textContent = "--";
        this.zImaginaryValue.textContent = "--";
        this.magnitudeValue.textContent = "--";
        
        // Clear chart
        if (this.chart) {
            this.chart.data.labels = [];
            this.chart.data.datasets[0].data = [];
            this.chart.update();
        }
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Initialize the device when the page loads
document.addEventListener('DOMContentLoaded', function() {
    window.ehaplosDevice = new EHaplosDevice();
});