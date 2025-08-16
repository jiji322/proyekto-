import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Bluetooth, User, Signal, Weight, Zap, TrendingUp, Stethoscope } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

interface SensorData {
  fsr1: string;
  fsr2: string;
  total: string;
  zReal: string;
  zImaginary: string;
  magnitude: string;
}

interface ChartDataPoint {
  frequency: number;
  magnitude: number;
}

type StatusType = "inactive" | "success" | "error" | "warning";

export default function Home() {
  const [patientName, setPatientName] = useState("");
  const [patientAge, setPatientAge] = useState("");
  const [isConnected, setIsConnected] = useState(false);
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [bluetoothStatus, setBluetoothStatus] = useState<StatusType>("inactive");
  const [fsrStatus, setFsrStatus] = useState<StatusType>("inactive");
  const [eisStatus, setEisStatus] = useState<StatusType>("inactive");
  const [sensorData, setSensorData] = useState<SensorData>({
    fsr1: "--",
    fsr2: "--", 
    total: "--",
    zReal: "--",
    zImaginary: "--",
    magnitude: "--"
  });
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [diagnosis, setDiagnosis] = useState("Device not connected. Please connect E-HAPLOS device to begin analysis.");
  
  const frequencies = [100000.0, 125892.0, 158489.0, 199526.0, 251188.0, 316228.0, 398107.0, 501187.0];

  const generateEISData = useCallback((frequency: number) => {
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
  }, []);

  const generateFSRData = useCallback(() => {
    const fsr1 = Math.random() * 50 + 10;
    const fsr2 = Math.random() * 50 + 10;
    const total = (fsr1 + fsr2) / 1000;

    return {
      fsr1: fsr1.toFixed(1),
      fsr2: fsr2.toFixed(1),
      total: total.toFixed(3)
    };
  }, []);

  const updateDiagnosis = useCallback((eisMagnitude: string, fsrTotal: string) => {
    if (!isConnected) {
      setDiagnosis("Device not connected. Please connect E-HAPLOS device to begin analysis.");
    } else if (isCalibrating) {
      setDiagnosis("EIS is calibrating in the air...");
    } else if (parseFloat(fsrTotal) < 0.020) {
      setDiagnosis("Insufficient contact pressure. Please ensure proper sensor contact.");
    } else {
      const magnitude = parseFloat(eisMagnitude);
      if (magnitude < 2500) {
        setDiagnosis("Normal soft tissue detected. Impedance values within expected range.");
      } else if (magnitude > 4000) {
        setDiagnosis("Possible dense mass detected. Higher impedance values observed. Further evaluation recommended.");
      } else {
        setDiagnosis("Tissue analysis in progress. Impedance values being evaluated.");
      }
    }
  }, [isConnected, isCalibrating]);

  const performFrequencySweep = useCallback(() => {
    if (!isConnected || isCalibrating) return;

    let frequencyIndex = 0;

    const sweepInterval = setInterval(() => {
      if (frequencyIndex >= frequencies.length) {
        frequencyIndex = 0;
        setChartData([]);
      }

      const currentFreq = frequencies[frequencyIndex];
      const eisData = generateEISData(currentFreq);
      const fsrData = generateFSRData();

      setSensorData({
        fsr1: fsrData.fsr1,
        fsr2: fsrData.fsr2,
        total: fsrData.total,
        zReal: eisData.zReal,
        zImaginary: eisData.zImaginary,
        magnitude: eisData.magnitude
      });

      setChartData(prev => [...prev, {
        frequency: currentFreq,
        magnitude: parseFloat(eisData.magnitude)
      }]);

      const totalPressureKg = parseFloat(fsrData.total);
      if (totalPressureKg >= 0.020) {
        setFsrStatus("success");
        setEisStatus("success");
      } else {
        setFsrStatus("error");
        setEisStatus("error");
      }

      updateDiagnosis(eisData.magnitude, fsrData.total);
      frequencyIndex++;
    }, 200);

    return () => clearInterval(sweepInterval);
  }, [isConnected, isCalibrating, frequencies, generateEISData, generateFSRData, updateDiagnosis]);

  useEffect(() => {
    if (isConnected && !isCalibrating) {
      const cleanup = performFrequencySweep();
      return cleanup;
    }
  }, [isConnected, isCalibrating, performFrequencySweep]);

  const handleConnection = async () => {
    if (!isConnected) {
      setIsConnecting(true);
      
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      setIsConnected(true);
      setIsCalibrating(true);
      setIsConnecting(false);
      setBluetoothStatus("success");
      setEisStatus("warning");
      
      setTimeout(() => {
        setIsCalibrating(false);
        setEisStatus("success");
      }, 5000);
    } else {
      setIsConnected(false);
      setIsCalibrating(false);
      setBluetoothStatus("inactive");
      setFsrStatus("inactive");
      setEisStatus("inactive");
      
      setSensorData({
        fsr1: "--",
        fsr2: "--",
        total: "--",
        zReal: "--",
        zImaginary: "--",
        magnitude: "--"
      });
      
      setChartData([]);
      updateDiagnosis("0", "0");
    }
  };

  const getButtonText = () => {
    if (isConnecting) return "Connecting...";
    if (isConnected) return "Disconnect Device";
    return "Connect E-HAPLOS Device";
  };

  const StatusIndicator = ({ status, label }: { status: StatusType; label: string }) => (
    <div className="flex items-center gap-3">
      <div className={`status-indicator status-${status}`} />
      <span className="text-medical-text font-medium">{label}</span>
    </div>
  );

  return (
    <div className="min-h-screen py-8 px-4" style={{ backgroundColor: "var(--medical-dark)" }}>
      <div className="max-w-6xl mx-auto">
        
        {/* Header Section */}
        <div className="text-center mb-8">
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-2">
            E-HAPLOS <span className="gradient-text">PROJECT</span>
          </h1>
          <p className="text-medical-text-dim text-lg mb-1">Gawa ng Filipino Para sa Filipino</p>
          <p className="text-medical-text text-sm">By Ralph Jirell</p>
        </div>

        {/* Medical Disclaimer */}
        <div className="disclaimer-banner p-4 mb-8 text-center rounded-lg">
          <div className="flex items-center justify-center gap-3">
            <AlertTriangle className="text-white text-xl" />
            <span className="text-white font-medium">
              MEDICAL DEVICE - FOR RESEARCH PURPOSES ONLY - NOT FOR CLINICAL DIAGNOSIS
            </span>
            <AlertTriangle className="text-white text-xl" />
          </div>
        </div>

        {/* Patient Information */}
        <Card className="medical-card mb-8">
          <CardHeader>
            <CardTitle className="text-xl font-semibold text-white flex items-center gap-2">
              <User className="text-medical-accent" />
              Patient Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <Label className="block text-medical-text mb-2 font-medium">Patient Name</Label>
                <Input
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  className="medical-input"
                  placeholder="Enter patient name"
                  data-testid="input-patient-name"
                />
              </div>
              <div>
                <Label className="block text-medical-text mb-2 font-medium">Patient Age</Label>
                <Input
                  type="number"
                  value={patientAge}
                  onChange={(e) => setPatientAge(e.target.value)}
                  className="medical-input"
                  placeholder="Enter age"
                  min="1"
                  max="120"
                  data-testid="input-patient-age"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Device Connection */}
        <Card className="medical-card mb-8">
          <CardContent className="pt-6 text-center">
            <Button
              onClick={handleConnection}
              disabled={isConnecting}
              className={`medical-button ${isConnecting ? 'pulse' : ''}`}
              data-testid="button-connect-device"
            >
              <Bluetooth className="mr-2" />
              {getButtonText()}
            </Button>
          </CardContent>
        </Card>

        {/* Status Indicators */}
        <Card className="medical-card mb-8">
          <CardHeader>
            <CardTitle className="text-xl font-semibold text-white flex items-center gap-2">
              <Signal className="text-medical-accent" />
              System Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-3 gap-6">
              <StatusIndicator status={bluetoothStatus} label="Bluetooth" />
              <StatusIndicator status={fsrStatus} label="FSR Sensors" />
              <StatusIndicator status={eisStatus} label="EIS Readings" />
            </div>
          </CardContent>
        </Card>

        {/* Sensor Data Panels */}
        <div className="grid lg:grid-cols-2 gap-8 mb-8">
          
          {/* FSR Data Panel */}
          <Card className="medical-card">
            <CardHeader>
              <CardTitle className="text-xl font-semibold text-white flex items-center gap-2">
                <Weight className="text-medical-accent" />
                Force-Sensing Resistors (FSR)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-medical-text">FSR 1 (g)</span>
                  <span className="data-value" data-testid="text-fsr1-value">{sensorData.fsr1}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-medical-text">FSR 2 (g)</span>
                  <span className="data-value" data-testid="text-fsr2-value">{sensorData.fsr2}</span>
                </div>
                <div className="border-t border-medical-border pt-4">
                  <div className="flex justify-between items-center">
                    <span className="text-white font-semibold">Total Pressure (kg)</span>
                    <span className="data-value text-medical-accent" data-testid="text-total-pressure">{sensorData.total}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* EIS Data Panel */}
          <Card className="medical-card">
            <CardHeader>
              <CardTitle className="text-xl font-semibold text-white flex items-center gap-2">
                <Zap className="text-medical-accent" />
                Electrical Impedance Spectroscopy (EIS)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-medical-text">Z Real (Ohms)</span>
                  <span className="data-value" data-testid="text-z-real">{sensorData.zReal}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-medical-text">Z Imaginary (Ohms)</span>
                  <span className="data-value" data-testid="text-z-imaginary">{sensorData.zImaginary}</span>
                </div>
                <div className="border-t border-medical-border pt-4">
                  <div className="flex justify-between items-center">
                    <span className="text-white font-semibold">Magnitude (Ohms)</span>
                    <span className="data-value text-medical-accent" data-testid="text-magnitude">{sensorData.magnitude}</span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Real-Time Graph */}
        <Card className="medical-card mb-8">
          <CardHeader>
            <CardTitle className="text-xl font-semibold text-white flex items-center gap-2">
              <TrendingUp className="text-medical-accent" />
              Real-Time Frequency vs. Impedance Magnitude
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64" data-testid="chart-impedance">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--medical-border)" />
                  <XAxis 
                    dataKey="frequency" 
                    stroke="var(--medical-text-dim)"
                    tick={{ fill: "var(--medical-text-dim)" }}
                    label={{ value: 'Frequency (Hz)', position: 'insideBottom', offset: -5, style: { textAnchor: 'middle', fill: "var(--medical-text)" } }}
                  />
                  <YAxis 
                    stroke="var(--medical-text-dim)"
                    tick={{ fill: "var(--medical-text-dim)" }}
                    label={{ value: 'Magnitude (Ohms)', angle: -90, position: 'insideLeft', style: { textAnchor: 'middle', fill: "var(--medical-text)" } }}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: "var(--medical-card)", 
                      border: "1px solid var(--medical-border)",
                      borderRadius: "8px",
                      color: "var(--medical-text)"
                    }}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="magnitude" 
                    stroke="var(--medical-accent)" 
                    strokeWidth={2}
                    dot={{ fill: "var(--medical-accent)", strokeWidth: 2, r: 4 }}
                    activeDot={{ r: 6, stroke: "var(--medical-accent)", strokeWidth: 2, fill: "var(--medical-accent)" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Diagnosis Section */}
        <Card className="medical-card mb-8">
          <CardHeader>
            <CardTitle className="text-xl font-semibold text-white flex items-center gap-2">
              <Stethoscope className="text-medical-accent" />
              Diagnosis & Analysis
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="bg-medical-dark rounded-lg p-4 border-l-4 border-medical-accent">
              <p className="text-medical-text text-lg" data-testid="text-diagnosis">
                {diagnosis}
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Footer Disclaimer */}
        <div className="text-center text-medical-text-dim text-sm border-t border-medical-border pt-6">
          <p>This device is for research and educational purposes only. Results should not be used for medical diagnosis without professional consultation.</p>
          <p className="mt-2">© 2024 E-HAPLOS PROJECT. All rights reserved.</p>
        </div>

      </div>
    </div>
  );
}
