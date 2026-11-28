import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  User,
  Phone,
  Truck,
  Building2,
  CreditCard,
  Upload,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Lock,
  Sparkles,
  FileImage,
} from 'lucide-react';
import { AppHeader } from '../components/layout/AppHeader';
import { MobileBottomNav } from '../components/layout/MobileBottomNav';
import { VoiceAgentHUD } from '../components/voice/VoiceAgentHUD';
import { VoiceOrb } from '../components/voice/VoiceOrb';
import { useAppStore } from '../store/useAppStore';
import { apiClient } from '../api/client';
import { DigiLockerVerifyResponse, DriverRecord } from '../api/types';

function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 720;
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => resolve(reader.result as string);
      img.src = reader.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function DriverRegister() {
  const { theme } = useAppStore();
  const isDark = theme === 'dark';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [truckNumber, setTruckNumber] = useState('');
  const [companyName, setCompanyName] = useState('North-East Highway Logistics');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [licensePhoto, setLicensePhoto] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string>('');

  // DigiLocker Verification State
  const [digiOpen, setDigiOpen] = useState(false);
  const [otp, setOtp] = useState('482910');
  const [verifying, setVerifying] = useState(false);
  const [digiResult, setDigiResult] = useState<DigiLockerVerifyResponse | null>(null);

  // Submission State
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState<DriverRecord | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoName(file.name);
    const dataUrl = await compressImageFile(file);
    setLicensePhoto(dataUrl);
  };

  const handleDigiLockerVerify = async () => {
    if (!licenseNumber.trim() || !fullName.trim()) {
      setErrorMsg('Please enter your Full Name and Driving License Number first.');
      return;
    }
    setErrorMsg(null);
    setVerifying(true);
    const res = await apiClient.verifyDigiLocker({
      full_name: fullName.trim(),
      license_number: licenseNumber.trim(),
      otp: otp.trim() || '482910',
    });
    setDigiResult(res);
    setVerifying(false);
    setDigiOpen(false);
  };

  const handleFinalSubmit = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    const rec = await apiClient.registerDriver({
      full_name: fullName.trim(),
      phone: phone.trim(),
      truck_number: truckNumber.trim().toUpperCase(),
      license_number: licenseNumber.trim().toUpperCase(),
      license_photo: licensePhoto,
      company_name: companyName.trim() || 'North-East Logistics',
      digilocker_verified: Boolean(digiResult?.verified),
      digilocker_ref_id: digiResult?.digilocker_ref_id ?? null,
      digilocker_rto: digiResult?.issuing_rto ?? null,
    });
    setRegistered(rec);
    setSubmitting(false);
  };

  const canGoStep2 = fullName.trim().length >= 2 && phone.trim().length >= 8 && truckNumber.trim().length >= 4;
  const canGoStep3 = licenseNumber.trim().length >= 6;

  const inputClass = `w-full pl-10 pr-4 py-3 rounded-card border text-sm font-sans transition-colors focus:outline-none focus:ring-2 focus:ring-chakra-500 ${
    isDark
      ? 'bg-night-950 border-white/15 text-white placeholder:text-mist-300/45'
      : 'bg-paper-50/70 border-ink-900/15 text-ink-900 placeholder:text-ink-900/40'
  }`;

  return (
    <div className={`min-h-screen pb-24 sm:pb-12 ${isDark ? 'bg-night-950 text-white' : 'bg-paper-50 text-ink-900'}`}>
      <AppHeader />

      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-8">
        {/* Clean Friendly Title */}
        <div className="text-center space-y-2 mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-pill bg-chakra-500/15 border border-chakra-500/30 text-chakra-500 font-mono text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>DIGILOCKER KYC · FLEET ONBOARDING</span>
          </div>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight">
            Truck Driver Registration
          </h1>
          <p className="text-sm text-mist-300 max-w-md mx-auto">
            Register once with DigiLocker license verification. Your logistics company receives your verified profile immediately.
          </p>
        </div>

        {/* Success Digital Driver Pass */}
        {registered ? (
          <div
            className={`rounded-[22px] border p-6 sm:p-8 space-y-6 shadow-panel ${
              isDark ? 'bg-night-900 border-risk-low/40' : 'bg-white border-risk-low/40'
            }`}
          >
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-risk-low/15 border border-risk-low/40 flex items-center justify-center">
                <CheckCircle2 className="w-9 h-9 text-risk-low" />
              </div>
              <h2 className="font-display font-bold text-2xl">Driver Registered &amp; Synced</h2>
              <p className="text-sm text-mist-300 max-w-md">
                Profile stored in DISHA Logistics Registry and immediately visible in the Admin Fleet Portal.
              </p>
            </div>

            <div className={`rounded-panel border p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono ${isDark ? 'bg-night-950/80 border-white/10' : 'bg-paper-50 border-ink-900/10'}`}>
              <div>
                <span className="text-mist-300 block text-[10px]">DRIVER NAME</span>
                <strong className="text-sm font-sans">{registered.full_name}</strong>
              </div>
              <div>
                <span className="text-mist-300 block text-[10px]">TRUCK NUMBER</span>
                <strong className="text-sm text-saffron-500">{registered.truck_number}</strong>
              </div>
              <div>
                <span className="text-mist-300 block text-[10px]">CONTACT NO.</span>
                <strong>{registered.phone}</strong>
              </div>
              <div>
                <span className="text-mist-300 block text-[10px]">DRIVING LICENSE</span>
                <strong>{registered.license_number}</strong>
              </div>
              <div>
                <span className="text-mist-300 block text-[10px]">DIGILOCKER KYC</span>
                <strong className={registered.digilocker_status === 'verified' ? 'text-risk-low' : 'text-risk-high'}>
                  {registered.digilocker_status === 'verified'
                    ? `✓ Verified (${registered.digilocker_ref_id})`
                    : 'Pending Manual Check'}
                </strong>
              </div>
              <div>
                <span className="text-mist-300 block text-[10px]">COMPANY</span>
                <strong className="font-sans">{registered.company_name}</strong>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <Link
                to="/admin"
                className="flex items-center justify-center gap-2 py-3.5 px-5 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white font-semibold text-sm transition-colors"
              >
                <span>View in Admin Portal</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/driver"
                className={`flex items-center justify-center gap-2 py-3.5 px-5 rounded-card border font-semibold text-sm transition-colors ${
                  isDark ? 'border-white/15 bg-night-800 hover:bg-night-800/80' : 'border-ink-900/15 bg-paper-50 hover:bg-ink-900/5'
                }`}
              >
                <span>Start Driver Mode</span>
              </Link>
            </div>
          </div>
        ) : (
          <div
            className={`rounded-[22px] border p-5 sm:p-7 shadow-panel space-y-6 ${
              isDark ? 'bg-night-900 border-white/12' : 'bg-white border-ink-900/12'
            }`}
          >
            {/* Friendly 3-Step Indicator */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { num: 1, label: 'Driver & Truck' },
                { num: 2, label: 'License & DigiLocker' },
                { num: 3, label: 'Confirm' },
              ].map((s) => {
                const active = step === s.num;
                const done = step > s.num;
                return (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => {
                      if (s.num === 1 || (s.num === 2 && canGoStep2) || (s.num === 3 && canGoStep2 && canGoStep3)) {
                        setStep(s.num as 1 | 2 | 3);
                      }
                    }}
                    className={`flex items-center justify-center gap-2 py-2.5 px-2 rounded-card border text-xs font-mono transition-all ${
                      active
                        ? 'border-saffron-500 bg-saffron-500/15 text-saffron-500 font-bold'
                        : done
                          ? 'border-risk-low/40 bg-risk-low/10 text-risk-low'
                          : isDark
                            ? 'border-white/10 text-mist-300'
                            : 'border-ink-900/10 text-ink-900/50'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full border border-current flex items-center justify-center text-[11px] shrink-0">
                      {done ? '✓' : s.num}
                    </span>
                    <span className="truncate">{s.label}</span>
                  </button>
                );
              })}
            </div>

            {errorMsg && (
              <div className="p-3 rounded-card bg-risk-blocked/15 border border-risk-blocked/40 text-xs font-mono text-risk-blocked">
                {errorMsg}
              </div>
            )}

            {/* STEP 1: Driver & Truck Details */}
            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Driver Full Name *</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-mist-300 absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Rajesh Sharma"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Mobile Contact No. *</label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-mist-300 absolute left-3.5 top-3.5" />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98640 XXXXX"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1.5">Truck Registration No. *</label>
                    <div className="relative">
                      <Truck className="w-4 h-4 text-saffron-500 absolute left-3.5 top-3.5" />
                      <input
                        type="text"
                        value={truckNumber}
                        onChange={(e) => setTruckNumber(e.target.value.toUpperCase())}
                        placeholder="AS-01-TR-7742"
                        className={`${inputClass} font-mono uppercase`}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Logistics Company / Fleet Owner</label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-mist-300 absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. Brahmaputra Freight Lines"
                      className={inputClass}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canGoStep2}
                  onClick={() => setStep(2)}
                  className="w-full py-3.5 rounded-card bg-saffron-500 hover:bg-saffron-600 disabled:opacity-45 text-always-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Continue to Driving License &amp; DigiLocker</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* STEP 2: Driving License Photo + DigiLocker Verification */}
            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Driving License Number *</label>
                  <div className="relative">
                    <CreditCard className="w-4 h-4 text-chakra-500 absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      value={licenseNumber}
                      onChange={(e) => setLicenseNumber(e.target.value.toUpperCase())}
                      placeholder="AS01-20210048291"
                      className={`${inputClass} font-mono uppercase`}
                    />
                  </div>
                </div>

                {/* Official-style DigiLocker Verification Box */}
                <div
                  className={`rounded-panel border p-4 space-y-3 ${
                    digiResult?.verified
                      ? 'border-risk-low/50 bg-risk-low/10'
                      : 'border-chakra-500/40 bg-chakra-500/10'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-card bg-chakra-500 text-always-white flex items-center justify-center shrink-0">
                        <Lock className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-display font-bold text-sm">DigiLocker Instant DL Verification</p>
                        <p className="text-xs text-mist-300">
                          {digiResult?.verified
                            ? `${digiResult.digilocker_ref_id} · ${digiResult.issuing_rto}`
                            : 'Pull verified Driving License directly from MoRTH Parivahan'}
                        </p>
                      </div>
                    </div>

                    {digiResult?.verified ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-risk-low text-always-white font-mono text-xs font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verified
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDigiOpen((o) => !o)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-card bg-chakra-500 hover:bg-chakra-500/90 text-always-white text-xs font-semibold transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Verify with DigiLocker</span>
                      </button>
                    )}
                  </div>

                  {digiOpen && !digiResult?.verified && (
                    <div className={`p-4 rounded-card border space-y-3 ${isDark ? 'bg-night-950 border-white/10' : 'bg-white border-ink-900/10'}`}>
                      <p className="text-xs text-mist-300">
                        Enter the 6-digit DigiLocker Aadhaar consent OTP (demo pre-filled) to fetch your Driving License record:
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={otp}
                          onChange={(e) => setOtp(e.target.value)}
                          maxLength={6}
                          placeholder="6-digit OTP"
                          className={`flex-1 px-3.5 py-2.5 rounded-card border font-mono text-sm tracking-widest text-center ${
                            isDark ? 'bg-night-900 border-white/15 text-white' : 'bg-paper-50 border-ink-900/15 text-ink-900'
                          }`}
                        />
                        <button
                          type="button"
                          disabled={verifying}
                          onClick={handleDigiLockerVerify}
                          className="px-5 py-2.5 rounded-card bg-saffron-500 hover:bg-saffron-600 text-always-white font-semibold text-xs transition-colors disabled:opacity-50"
                        >
                          {verifying ? 'Verifying…' : 'Confirm & Fetch DL'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Driving License Photo Upload */}
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Driving License Photo (Front)</label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className={`rounded-panel border-2 border-dashed p-5 text-center cursor-pointer transition-colors ${
                      licensePhoto
                        ? 'border-risk-low/60 bg-risk-low/5'
                        : isDark
                          ? 'border-white/15 hover:border-saffron-500/60 bg-night-950/50'
                          : 'border-ink-900/15 hover:border-saffron-500/60 bg-paper-50'
                    }`}
                  >
                    {licensePhoto ? (
                      <div className="space-y-3">
                        <img
                          src={licensePhoto}
                          alt="Uploaded Driving License preview"
                          className="max-h-44 mx-auto rounded-card border border-white/15 object-contain"
                        />
                        <p className="font-mono text-xs text-risk-low flex items-center justify-center gap-1.5">
                          <FileImage className="w-3.5 h-3.5" />
                          <span>{photoName || 'License photo attached'} — tap to replace</span>
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2 py-2">
                        <Upload className="w-7 h-7 text-saffron-500 mx-auto" />
                        <p className="text-sm font-semibold">Tap to take photo or upload Driving License</p>
                        <p className="text-xs text-mist-300">Auto-compressed for fast upload · JPG / PNG</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className={`px-4 py-3.5 rounded-card border font-semibold text-sm inline-flex items-center gap-1.5 ${
                      isDark ? 'border-white/15 bg-night-950' : 'border-ink-900/15 bg-paper-50'
                    }`}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back</span>
                  </button>
                  <button
                    type="button"
                    disabled={!canGoStep3}
                    onClick={() => setStep(3)}
                    className="flex-1 py-3.5 rounded-card bg-saffron-500 hover:bg-saffron-600 disabled:opacity-45 text-always-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>Review Registration</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: Final Review & Submit */}
            {step === 3 && (
              <div className="space-y-5">
                <div className={`rounded-panel border p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm ${isDark ? 'bg-night-950/70 border-white/10' : 'bg-paper-50 border-ink-900/10'}`}>
                  <div>
                    <span className="font-mono text-[10px] text-mist-300 block">DRIVER NAME</span>
                    <strong>{fullName}</strong>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] text-mist-300 block">CONTACT NUMBER</span>
                    <strong className="font-mono">{phone}</strong>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] text-mist-300 block">TRUCK NUMBER</span>
                    <strong className="font-mono text-saffron-500">{truckNumber}</strong>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] text-mist-300 block">LOGISTICS COMPANY</span>
                    <strong>{companyName}</strong>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] text-mist-300 block">DRIVING LICENSE</span>
                    <strong className="font-mono">{licenseNumber}</strong>
                  </div>
                  <div>
                    <span className="font-mono text-[10px] text-mist-300 block">DIGILOCKER STATUS</span>
                    <strong className={digiResult?.verified ? 'text-risk-low' : 'text-risk-high'}>
                      {digiResult?.verified ? `✓ Verified (${digiResult.digilocker_ref_id})` : 'Not verified yet (manual review)'}
                    </strong>
                  </div>
                </div>

                {licensePhoto && (
                  <div className="text-center">
                    <img
                      src={licensePhoto}
                      alt="Driving license ready for submission"
                      className="max-h-36 mx-auto rounded-card border border-white/15"
                    />
                  </div>
                )}

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className={`px-4 py-3.5 rounded-card border font-semibold text-sm inline-flex items-center gap-1.5 ${
                      isDark ? 'border-white/15 bg-night-950' : 'border-ink-900/15 bg-paper-50'
                    }`}
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleFinalSubmit}
                    className="flex-1 py-3.5 rounded-card bg-saffron-500 hover:bg-saffron-600 disabled:opacity-50 text-always-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{submitting ? 'Submitting to Fleet Admin…' : 'Complete Registration'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <VoiceAgentHUD />
      <VoiceOrb />
      <MobileBottomNav />
    </div>
  );
}
