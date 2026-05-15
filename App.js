import React, { useEffect, useMemo, useState } from "react";
import {
  ref,
  get,
  set
} from "firebase/database";
import { db, auth } from "./firebase";

import {
  Zap,
  Activity,
  IndianRupee,
  Home,
  BarChart3,
  Cpu,
  User,
  Power,
  PowerOff,
  Fan,
  Refrigerator,
  Tv,
  Lightbulb,
  AirVent,
  Bell,
  Settings,
  Mail,
  Phone,
  MapPin,
  LogOut,
  ShieldCheck,
  KeyRound,
  UserPlus,
  LogIn,
  SunMedium,
  BatteryCharging,
  Wifi,
  Receipt,
  CalendarDays,
  CreditCard,
  FileText,
  CheckCircle2,
} from "lucide-react";

import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart as RechartsBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";

import { RecaptchaVerifier, signInWithPhoneNumber } from "firebase/auth";
import { QRCodeCanvas } from "qrcode.react";

// ❌ REMOVE this (causing error if unused)
// import { ref, get } from "firebase/database";

// Andhra Pradesh DISCOM Electricity Tariff Rates (2024-25)
// Domestic Consumer - General Rate
const TARIFF_PER_UNIT = 6.50; // ₹6.50 per unit (AP domestic average rate)
const BILLING_DAYS = 30;
const USE_DEMO_OTP = true;

const COLORS = ["#DA5B01", "#F58B39", "#FFB26B", "#8A4B24", "#FFC999"];

// Devices will be populated from hardware connection
const initialDevices = [];

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;

  return (
    <div
      style={{
        background: "#171717",
        border: "1px solid #2b2b2b",
        borderRadius: "14px",
        padding: "10px 12px",
        color: "#F5F5F5",
        fontSize: "13px",
        boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
      }}
    >
      <div style={{ marginBottom: "4px", color: "#B8B8B8" }}>{label}</div>
      {payload.map((item, index) => (
        <div key={index} style={{ color: item.color || "#DA5B01" }}>
          {item.name}: {item.value}
        </div>
      ))}
    </div>
  );
}

function App() {
  const [appScreen, setAppScreen] = useState("register");
  const [activeTab, setActiveTab] = useState("Home");
  const [range, setRange] = useState("TODAY");
  const [devices, setDevices] = useState(initialDevices);
  const [newDevice, setNewDevice] = useState({
  name: "",
  watts: "",
  hoursPerDay: "",
  room: "",
});
  const [billingStatus, setBillingStatus] = useState("Unpaid");
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [showPaymentOptions, setShowPaymentOptions] = useState(false);

  const [registerForm, setRegisterForm] = useState({
    serviceNumber: "",
    otp: "",
    password: "",
    confirmPassword: "",
  });

  const [loginForm, setLoginForm] = useState({
    serviceNumber: "",
    password: "",
  });

  const [registerMessage, setRegisterMessage] = useState("");
  const [loginMessage, setLoginMessage] = useState("");
  const [currentUser, setCurrentUser] = useState(null);
  const [maskedPhone, setMaskedPhone] = useState("");
  const [confirmationResult, setConfirmationResult] = useState(null);
  const [authMode, setAuthMode] = useState("");
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [demoRegisterOtp, setDemoRegisterOtp] = useState("");

  // Live meter data will be populated from hardware connection
  const [liveMeterData, setLiveMeterData] = useState({
    voltage: null,
    current: null,
    power: null,
    energy: null,
  });

  const multiplier = range === "TODAY" ? 1 : range === "WEEK" ? 7 : 30;

  const updatedDevices = useMemo(() => {
    return devices.map((device) => {
      const livePower = device.isOn ? device.watts : 0;
      const current = device.isOn ? +(livePower / 220).toFixed(2) : 0;
      const energyKwh = +(
        ((device.watts * device.hoursPerDay * multiplier) / 1000) *
        (device.isOn ? 1 : 0)
      ).toFixed(2);
      const cost = +(energyKwh * TARIFF_PER_UNIT).toFixed(2);

      return {
        ...device,
        livePower,
        current,
        energyKwh,
        cost,
      };
    });
  }, [devices, multiplier]);

  const totals = useMemo(() => {
    const totalPower = updatedDevices.reduce((sum, d) => sum + d.livePower, 0);
    const totalCurrent = updatedDevices.reduce((sum, d) => sum + d.current, 0);
    const totalUnits = updatedDevices.reduce((sum, d) => sum + d.energyKwh, 0);

    const monthlyUnits = +devices
      .reduce((sum, device) => {
        if (!device.isOn) return sum;
        return sum + (device.watts * device.hoursPerDay * BILLING_DAYS) / 1000;
      }, 0)
      .toFixed(2);

    const subtotal = +(monthlyUnits * TARIFF_PER_UNIT).toFixed(2);
    // Only apply fixed charge and tax if devices are connected and have usage
    const fixedCharge = devices.length > 0 && monthlyUnits > 0 ? 120 : 0;
    const tax = devices.length > 0 && monthlyUnits > 0 ? +(subtotal * 0.05).toFixed(2) : 0;
    const finalBill = +(subtotal + fixedCharge + tax).toFixed(2);

    return {
      totalPower,
      totalCurrent: +totalCurrent.toFixed(2),
      totalUnits: +totalUnits.toFixed(2),
      monthlyUnits,
      subtotal,
      fixedCharge,
      tax,
      totalBill: finalBill,
    };
  }, [updatedDevices, devices]);

  const activeDevicesCount = updatedDevices.filter((d) => d.isOn).length;
  
  // TODO: Connect hardware here to populate liveMeterData and devices
  // useEffect(() => {
  //   // Replace with actual hardware connection logic
  //   // Example: const interval = setInterval(() => { getHardwareData() }, 1000);
  // }, []);
  const loadDistribution = updatedDevices
    .filter((d) => d.livePower > 0)
    .map((d) => ({
      name: d.name,
      value: d.livePower,
    }));

  const energyStats = updatedDevices.map((d) => ({
    name: d.name,
    units: d.energyKwh,
  }));

  const statCards = [
    { title: "Live Power", value: `${totals.totalPower} W`, subtitle: "Current active load", icon: Zap },
    { title: "Current Flow", value: `${totals.totalCurrent} A`, subtitle: "Real-time current", icon: Activity },
    { title: "Energy Used", value: `${totals.totalUnits} kWh`, subtitle: "Usage by selected range", icon: BatteryCharging },
    { title: "Estimated Bill", value: `₹${totals.totalBill}`, subtitle: "Monthly billing amount", icon: IndianRupee },
  ];

  const tabs = [
    { name: "Home", icon: Home },
    { name: "Stats", icon: BarChart3 },
    { name: "Devices", icon: Cpu },
    { name: "Billing", icon: Receipt },
    { name: "Profile", icon: User },
  ];

  const maskPhone = (phone) => {
    if (!phone) return "";
    const cleanPhone = String(phone).trim();
    if (cleanPhone.length < 6) return cleanPhone;
    return `${cleanPhone.slice(0, 3)}******${cleanPhone.slice(-2)}`;
  };

  const normalizeValue = (value) => {
    if (value === undefined || value === null) return "";
    return String(value).replace(/\s+/g, "").trim();
  };

  const normalizePhoneNumber = (phone) => {
    let cleanPhone = normalizeValue(phone);
    if (!cleanPhone) return "";

    cleanPhone = cleanPhone.replace(/-/g, "");

    if (!cleanPhone.startsWith("+")) {
      if (cleanPhone.length === 10) {
        cleanPhone = `+91${cleanPhone}`;
      } else if (cleanPhone.length === 12 && cleanPhone.startsWith("91")) {
        cleanPhone = `+${cleanPhone}`;
      }
    }

    return cleanPhone;
  };

  const getConsumerName = (consumerData) =>
    consumerData?.ownerName ||
    consumerData?.["Owner name"] ||
    consumerData?.owner ||
    consumerData?.name ||
    consumerData?.consumerName ||
    "";

  const getConsumerMobile = (consumerData) =>
    normalizePhoneNumber(
      consumerData?.mobile ||
        consumerData?.phone ||
        consumerData?.mobileNumber ||
        consumerData?.phoneNumber ||
        ""
    );

  const getConsumerEmail = (consumerData) =>
    consumerData?.email || consumerData?.mail || consumerData?.emailId || "";

  const getConsumerAddress = (consumerData) =>
    consumerData?.address || consumerData?.location || consumerData?.city || "";

  const isValidConsumerRecord = (consumerData) => !!getConsumerMobile(consumerData);

  const generateDemoOtp = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
  };

  const getFirebaseErrorMessage = (error) => {
    const code = error?.code || "";
    const message = error?.message || "";

    if (code.includes("auth/invalid-phone-number")) {
      return "Invalid mobile number format in Firestore.";
    }
    if (code.includes("auth/too-many-requests")) {
      return "Too many OTP attempts. Please wait and try again later.";
    }
    if (code.includes("auth/captcha-check-failed")) {
      return "reCAPTCHA verification failed. Please try again.";
    }
    if (code.includes("auth/quota-exceeded")) {
      return "Firebase OTP quota exceeded.";
    }
    if (code.includes("auth/missing-phone-number")) {
      return "Mobile number is missing in Firestore.";
    }
    if (code.includes("auth/internal-error")) {
      return "Firebase phone authentication setup is incomplete. Check Phone sign-in, Authorized domains, and firebase.js config.";
    }
    if (code.includes("auth/billing-not-enabled")) {
      return "Firebase billing is not enabled. Demo OTP mode is active.";
    }
    if (message) {
      return message;
    }
    return "Something went wrong. Please try again.";
  };

  const clearRecaptchaInstance = () => {
    if (window.recaptchaVerifier) {
      try {
        window.recaptchaVerifier.clear();
      } catch (error) {
        console.log("Recaptcha clear skipped:", error);
      }
      window.recaptchaVerifier = null;
    }
  };

  const getRecaptchaContainerId = (mode) => {
    return mode === "login" ? "recaptcha-container-login" : "recaptcha-container-register";
  };

  const setupRecaptcha = async (mode) => {
    const containerId = getRecaptchaContainerId(mode);
    const container = document.getElementById(containerId);

    if (!container) {
      return null;
    }

    clearRecaptchaInstance();

    try {
      const verifier = new RecaptchaVerifier(auth, containerId, {
        size: "normal",
      });

      window.recaptchaVerifier = verifier;
      await verifier.render();
      return verifier;
    } catch (error) {
      console.error("Recaptcha setup error:", error);
      return null;
    }
  };

  const fetchConsumerByServiceNumber = async (serviceNumber) => {
  try {
    const cleanServiceNumber = normalizeValue(serviceNumber);

    if (!cleanServiceNumber) {
      throw new Error("Please enter service number");
    }

    // Realtime Database fetch
    const snapshot = await get(
      ref(db,cleanServiceNumber)
    );

    if (!snapshot.exists()) {
      throw new Error("Service number not found.");
    }

    const consumerData = snapshot.val();

    const matchedConsumer = {
      id: cleanServiceNumber,
      ...consumerData,
    };

    if (!isValidConsumerRecord(matchedConsumer)) {
      throw new Error(
        "Mobile number is missing or invalid for this service number."
      );
    }

    return {
      ...matchedConsumer,
      ownerName: getConsumerName(matchedConsumer),
      mobile: getConsumerMobile(matchedConsumer),
      email: getConsumerEmail(matchedConsumer),
      address: getConsumerAddress(matchedConsumer),
    };
  } catch (error) {
    console.error("Realtime Database error:", error);
    throw error;
  }
};

  const sendOtpForRegister = async () => {
    try {
      setIsSendingOtp(true);
      setRegisterMessage("");

      const serviceNumber = normalizeValue(registerForm.serviceNumber);

      if (!serviceNumber) {
        setRegisterMessage("Please enter service number.");
        return;
      }

      const consumer = await fetchConsumerByServiceNumber(serviceNumber);

      if (!consumer.mobile || !consumer.mobile.startsWith("+")) {
        setRegisterMessage("Registered mobile number is invalid. Save it in Firestore like +919876543210.");
        return;
      }

      if (USE_DEMO_OTP) {
        const otp = generateDemoOtp();
        setDemoRegisterOtp(otp);
        setMaskedPhone(maskPhone(consumer.mobile));
        setAuthMode("register");
        setRegisterMessage(`Demo OTP sent to ${maskPhone(consumer.mobile)}`);
        return;
      }

      const verifier = await setupRecaptcha("register");

      if (!verifier) {
        setRegisterMessage("reCAPTCHA not ready. Please refresh and try again.");
        return;
      }

      const result = await signInWithPhoneNumber(auth, consumer.mobile, verifier);

      setConfirmationResult(result);
      setMaskedPhone(maskPhone(consumer.mobile));
      setAuthMode("register");
      setRegisterMessage(`OTP sent to registered mobile number ${maskPhone(consumer.mobile)}`);
    } catch (error) {
      console.error("Register OTP error:", error);
      setRegisterMessage(getFirebaseErrorMessage(error));
      clearRecaptchaInstance();
    } finally {
      setIsSendingOtp(false);
    }
  };

  const verifyOtpAndRegister = async (e) => {
    e.preventDefault();

    try {
      setRegisterMessage("");

      if (!registerForm.otp || !registerForm.password || !registerForm.confirmPassword) {
        setRegisterMessage("Please fill all fields.");
        return;
      }

      if (registerForm.password.length < 6) {
        setRegisterMessage("Password must be at least 6 characters.");
        return;
      }

      if (registerForm.password !== registerForm.confirmPassword) {
        setRegisterMessage("Passwords do not match.");
        return;
      }

      if (USE_DEMO_OTP) {
        if (!demoRegisterOtp) {
          setRegisterMessage("Please send OTP first.");
          return;
        }

        if (registerForm.otp !== demoRegisterOtp) {
          setRegisterMessage("Invalid OTP.");
          return;
        }
      } else {
        if (!confirmationResult) {
          setRegisterMessage("Please send OTP first.");
          return;
        }

        const credential = await confirmationResult.confirm(registerForm.otp);
        if (!credential?.user) {
          setRegisterMessage("OTP verification failed.");
          return;
        }
      }

      const cleanServiceNumber = normalizeValue(registerForm.serviceNumber);
      const consumer = await fetchConsumerByServiceNumber(cleanServiceNumber);

      await set(ref(db, "users", cleanServiceNumber), {
  serviceNumber: cleanServiceNumber,
  ownerName: consumer.ownerName || "",
  mobile: consumer.mobile || "",
  email: consumer.email || "",
  address: consumer.address || "",
  password: registerForm.password,
});

      setRegisterForm({
        serviceNumber: "",
        otp: "",
        password: "",
        confirmPassword: "",
      });
      setConfirmationResult(null);
      setMaskedPhone("");
      setAuthMode("");
      setDemoRegisterOtp("");
      setRegisterMessage("Registration successful. Please login now.");
      setAppScreen("login");
      clearRecaptchaInstance();
    } catch (error) {
      console.error("Register verify error:", error);
      setRegisterMessage(getFirebaseErrorMessage(error));
    }
  };

  const verifyOtpAndLogin = async (e) => {
    e.preventDefault();

    try {
      setLoginMessage("");

      const cleanServiceNumber = normalizeValue(loginForm.serviceNumber);

      if (!cleanServiceNumber) {
        setLoginMessage("Please enter service number.");
        return;
      }

      if (!loginForm.password) {
        setLoginMessage("Please enter password.");
        return;
      }

const snapshot = await get(
  ref(db, "users/" + cleanServiceNumber)
);;

  if (!snapshot.exists()) {
        setLoginMessage("This service number is not registered. Please register first.");
        return;
      }
const userData = snapshot.val();
      if (userData.password !== loginForm.password) {
        setLoginMessage("Incorrect password.");
        return;
      }

      setCurrentUser({
        serviceNumber: userData.serviceNumber,
        name: userData.ownerName || "",
        mobile: userData.mobile || "",
        email: userData.email || "",
        address: userData.address || "",
      });

      setBillingStatus("Unpaid");
      setLoginForm({
        serviceNumber: "",
        password: "",
      });
      setConfirmationResult(null);
      setMaskedPhone("");
      setAuthMode("");
      setAppScreen("dashboard");
      setActiveTab("Home");
      clearRecaptchaInstance();
    } catch (error) {
      console.error("Login error:", error);
      setLoginMessage(error.message || "Login failed.");
    }
  };

 const toggleDevice = (id) => {
  setDevices((prev) =>
    prev.map((device) =>
      device.id === id ? { ...device, isOn: !device.isOn } : device
    )
  );
};

const addDevice = () => {
  if (!newDevice.name || !newDevice.watts) {
    alert("Enter device name and watts");
    return;
  }

  const newItem = {
    id: Date.now(),
    name: newDevice.name,
    icon: Cpu,
    watts: Number(newDevice.watts),
    hoursPerDay: Number(newDevice.hoursPerDay) || 1,
    isOn: true,
    room: newDevice.room || "Custom",
  };

  setDevices([...devices, newItem]);

  setNewDevice({
    name: "",
    watts: "",
    hoursPerDay: "",
    room: "",
  });
};

  const handleRegisterChange = (e) => {
    const { name, value } = e.target;
    setRegisterForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleLoginChange = (e) => {
    const { name, value } = e.target;
    setLoginForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };
const handleLogout = () => {
  setCurrentUser(null);
  setAppScreen("login");
  setActiveTab("Home");
  setBillingStatus("Unpaid");
  setMaskedPhone("");
  setConfirmationResult(null);
  setAuthMode("");
  setDemoRegisterOtp("");
};
  const handlePayBill = () => {
  setShowPaymentOptions(true);
};



const completePayment = (method) => {
  const paymentRecord = {
    id: Date.now(),
    date: new Date().toLocaleString(),
    serviceNumber: currentUser?.serviceNumber || "-",
    amount: totals.totalBill,
    units: totals.monthlyUnits,
    status: "Paid",
    paymentMethod: method,
  };

  setPaymentHistory((prev) => [paymentRecord, ...prev]);
  setBillingStatus("Paid");
  setShowPaymentOptions(false);
  alert(`Payment successful using ${method}`);
};

  const renderAuthHeader = (title, subtitle) => (
    <div style={styles.authHeader}>
      <div style={styles.brandPill}>
        <Zap size={18} />
        <span>Helio Energy</span>
      </div>
      <h1 style={styles.authTitle}>{title}</h1>
      <p style={styles.authSubtitle}>{subtitle}</p>
    </div>
  );

  const renderRegisterPage = () => (
    <div style={styles.authPage}>
      <div style={styles.authShell}>
        <div style={styles.authLeftPanel}>
          <div style={styles.heroBadge}>Smart Energy Platform</div>
          <h1 style={styles.heroTitle}>Smarter power monitoring for every connected space</h1>
          <p style={styles.heroText}>
            Register using your service number. The OTP will be sent automatically
            to the mobile number linked with that service number.
          </p>

          <div style={styles.heroStats}>
            <div style={styles.heroStatCard}>
              <SunMedium size={18} />
              <span>Real-time usage</span>
            </div>
            <div style={styles.heroStatCard}>
              <Wifi size={18} />
              <span>Connected devices</span>
            </div>
            <div style={styles.heroStatCard}>
              <IndianRupee size={18} />
              <span>Instant bill estimate</span>
            </div>
          </div>
        </div>

        <div style={styles.authCard}>
          {renderAuthHeader(
            "Create Account",
            "Enter service number and verify OTP sent to the linked mobile number"
          )}

          <form onSubmit={verifyOtpAndRegister} style={styles.form}>
            <div style={styles.inputGrid}>
              <div style={styles.inputGroup}>
                <label style={styles.label}>Service Number</label>
                <input
                  type="text"
                  name="serviceNumber"
                  value={registerForm.serviceNumber}
                  onChange={handleRegisterChange}
                  style={styles.input}
                  placeholder="Enter service number"
                />
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>OTP</label>
                <input
                  type="text"
                  name="otp"
                  value={registerForm.otp}
                  onChange={handleRegisterChange}
                  style={styles.input}
                  placeholder="Enter OTP"
                />
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>Password</label>
                <input
                  type="password"
                  name="password"
                  value={registerForm.password}
                  onChange={handleRegisterChange}
                  style={styles.input}
                  placeholder="Create password"
                />
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>Confirm Password</label>
                <input
                  type="password"
                  name="confirmPassword"
                  value={registerForm.confirmPassword}
                  onChange={handleRegisterChange}
                  style={styles.input}
                  placeholder="Confirm password"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={sendOtpForRegister}
              disabled={isSendingOtp}
              style={{
                ...styles.primaryButton,
                ...styles.secondaryButton,
                opacity: isSendingOtp ? 0.7 : 1,
                cursor: isSendingOtp ? "not-allowed" : "pointer",
              }}
            >
              <ShieldCheck size={18} />
              {isSendingOtp ? "Sending OTP..." : "Send OTP"}
            </button>

            <button type="submit" style={styles.primaryButton}>
              <UserPlus size={18} />
              Verify OTP & Register
            </button>

            {authMode === "register" && (
              <div style={styles.maskBox}>OTP sent to: {maskedPhone}</div>
            )}

            {registerMessage ? <div style={styles.messageBox}>{registerMessage}</div> : null}

            {USE_DEMO_OTP && demoRegisterOtp ? (
              <div style={styles.messageBox}>Demo OTP: {demoRegisterOtp}</div>
            ) : null}

            <div id="recaptcha-container-register" style={styles.recaptchaBox} />

            <p style={styles.switchText}>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => {
                  setAppScreen("login");
                  setRegisterMessage("");
                  setMaskedPhone("");
                  setConfirmationResult(null);
                  setAuthMode("");
                  setDemoRegisterOtp("");
                  clearRecaptchaInstance();
                }}
                style={styles.linkButton}
              >
                Login here
              </button>
            </p>
          </form>
        </div>
      </div>
    </div>
  );

  const renderLoginPage = () => (
    <div style={styles.authPage}>
      <div style={styles.authShellLogin}>
        <div style={styles.authCardSmall}>
          {renderAuthHeader("Welcome Back", "Login with service number and password")}

          <form onSubmit={verifyOtpAndLogin} style={styles.form}>
            <div style={styles.inputGroup}>
              <label style={styles.label}>Service Number</label>
              <input
                type="text"
                name="serviceNumber"
                value={loginForm.serviceNumber}
                onChange={handleLoginChange}
                style={styles.input}
                placeholder="Enter service number"
              />
            </div>

            <div style={styles.inputGroup}>
              <label style={styles.label}>Password</label>
              <input
                type="password"
                name="password"
                value={loginForm.password}
                onChange={handleLoginChange}
                style={styles.input}
                placeholder="Enter password"
              />
            </div>

            <button type="submit" style={styles.primaryButton}>
              <LogIn size={18} />
              Login
            </button>

            {loginMessage ? <div style={styles.messageBox}>{loginMessage}</div> : null}

            <p style={styles.switchText}>
              New user?{" "}
              <button
                type="button"
                onClick={() => {
                  setAppScreen("register");
                  setLoginMessage("");
                  setMaskedPhone("");
                  setConfirmationResult(null);
                  setAuthMode("");
                  clearRecaptchaInstance();
                }}
                style={styles.linkButton}
              >
                Register here
              </button>
            </p>
          </form>
        </div>
      </div>
    </div>
  );

  const renderHome = () => (
    <>
      <div style={styles.topHero}>
        <div>
          <div style={styles.smallMuted}>Smart Home Energy</div>
          <h1 style={styles.dashboardTitle}>Energy Ecosystem Overview</h1>
          <p style={styles.dashboardSubtitle}>
            Monitor total power, energy usage, billing estimate, and connected device activity.
          </p>
        </div>
        <div style={styles.heroBadgeDark}>Live Sync Active</div>
      </div>

      <div style={styles.rangeRow}>
        {["TODAY", "WEEK", "MONTH"].map((item) => (
          <button
            key={item}
            onClick={() => setRange(item)}
            style={{
              ...styles.rangeButton,
              ...(range === item ? styles.rangeButtonActive : {}),
            }}
          >
            {item}
          </button>
        ))}
      </div>

      <div style={styles.cardGrid}>
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} style={styles.statCard}>
              <div style={styles.statGlow} />
              <div style={styles.statTop}>
                <div style={styles.statIconWrap}>
                  <Icon size={20} />
                </div>
                <span style={styles.statMini}>{card.title}</span>
              </div>
              <div style={styles.statBigValue}>{card.value}</div>
              <div style={styles.statSub}>{card.subtitle}</div>
            </div>
          );
        })}
      </div>

      <div style={styles.homeInfoGrid}>
        <div style={styles.darkPanelLarge}>
          <div style={styles.panelHeaderRow}>
            <h2 style={styles.panelTitle}>System Summary</h2>
            <span style={styles.orangeDot} />
          </div>

          <div style={styles.summaryGridDark}>
            <div style={styles.summaryCardDark}>
              <span style={styles.summaryLabelDark}>Active Devices</span>
              <strong style={styles.summaryValueDark}>{activeDevicesCount}</strong>
            </div>
            <div style={styles.summaryCardDark}>
              <span style={styles.summaryLabelDark}>Total Devices</span>
              <strong style={styles.summaryValueDark}>{updatedDevices.length}</strong>
            </div>
            <div style={styles.summaryCardDark}>
              <span style={styles.summaryLabelDark}>Tariff Rate</span>
              <strong style={styles.summaryValueDark}>₹{TARIFF_PER_UNIT}/kWh</strong>
            </div>
            <div style={styles.summaryCardDark}>
              <span style={styles.summaryLabelDark}>Usage Range</span>
              <strong style={styles.summaryValueDark}>{range}</strong>
            </div>
          </div>
        </div>

        <div style={styles.darkPanelLarge}>
          <div style={styles.panelHeaderRow}>
            <h2 style={styles.panelTitle}>Quick Status</h2>
            <span style={styles.orangeDot} />
          </div>

          <div style={styles.quickStatusGrid}>
            <div style={styles.quickStatusCardDark}>
              <Bell size={18} />
              <span>System Normal</span>
            </div>
            <div style={styles.quickStatusCardDark}>
              <Wifi size={18} />
              <span>Connected and Stable</span>
            </div>
            <div style={styles.quickStatusCardDark}>
              <BatteryCharging size={18} />
              <span>Energy Tracking Enabled</span>
            </div>
            <div style={styles.quickStatusCardDark}>
              <Cpu size={18} />
              <span>Device Control Available</span>
            </div>
          </div>
        </div>

        
      </div>
    </>
  );

  const renderStats = () => (
    <>
      <div style={styles.topHero}>
        <div>
          <div style={styles.smallMuted}>Analytics</div>
          <h1 style={styles.dashboardTitle}>Energy Statistics</h1>
          <p style={styles.dashboardSubtitle}>
            Analyze device load distribution and usage trends across the selected time range.
          </p>
        </div>
        <div style={styles.heroBadgeDark}>Usage Insights</div>
      </div>

      <div style={styles.rangeRow}>
        {["TODAY", "WEEK", "MONTH"].map((item) => (
          <button
            key={item}
            onClick={() => setRange(item)}
            style={{
              ...styles.rangeButton,
              ...(range === item ? styles.rangeButtonActive : {}),
            }}
          >
            {item}
          </button>
        ))}
      </div>

      <div style={styles.chartGrid}>
        <div style={styles.chartCardDark}>
          <div style={styles.panelHeaderRow}>
            <h2 style={styles.panelTitle}>Active Load Distribution</h2>
            <span style={styles.orangeDot} />
          </div>

          <div style={{ width: "100%", height: 300 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={loadDistribution}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={105}
                  innerRadius={62}
                  paddingAngle={4}
                >
                  {loadDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div style={styles.legendWrap}>
            {loadDistribution.map((item, index) => (
              <div key={item.name} style={styles.legendItemDark}>
                <span
                  style={{
                    ...styles.legendDot,
                    backgroundColor: COLORS[index % COLORS.length],
                  }}
                />
                <span style={styles.legendTextDark}>
                  {item.name}: {item.value} W
                </span>
              </div>
            ))}
          </div>
        </div>

        <div style={styles.chartCardDark}>
          <div style={styles.panelHeaderRow}>
            <h2 style={styles.panelTitle}>Energy Usage by Device</h2>
            <span style={styles.orangeDot} />
          </div>

          <div style={{ width: "100%", height: 300 }}>
            <ResponsiveContainer>
              <RechartsBarChart data={energyStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2A2A2A" />
                <XAxis dataKey="name" stroke="#9F9F9F" />
                <YAxis stroke="#9F9F9F" />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ color: "#F5F5F5" }} />
                <Bar dataKey="units" fill="#DA5B01" radius={[10, 10, 0, 0]} />
              </RechartsBarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </>
  );

  const renderDevices = () => (
    <>
      <div style={styles.topHero}>
        <div>
          <div style={styles.smallMuted}>Control Center</div>
          <h1 style={styles.dashboardTitle}>Connected Devices</h1>
          <p style={styles.dashboardSubtitle}>
            Turn appliances ON or OFF and track their live power, current, units, and cost.
          </p>
        </div>
        <div style={styles.heroBadgeDark}>Device Control</div>
      </div>

      <div style={{ ...styles.profileCardDark, marginBottom: "18px" }}>
        <div style={styles.panelHeaderRow}>
          <h2 style={styles.panelTitle}>Main Meter Live Reading</h2>
          <span style={styles.orangeDot} />
        </div>

        <div style={styles.profileInfoList}>
          <div style={styles.profileInfoItemDark}>
            <Zap size={16} />
            <span>Voltage: {liveMeterData.voltage !== null ? `${liveMeterData.voltage} V` : "Awaiting Hardware"}</span>
          </div>

          <div style={styles.profileInfoItemDark}>
            <Activity size={16} />
            <span>Current: {liveMeterData.current !== null ? `${liveMeterData.current} A` : "Awaiting Hardware"}</span>
          </div>

          <div style={styles.profileInfoItemDark}>
            <BatteryCharging size={16} />
            <span>Power: {liveMeterData.power !== null ? `${liveMeterData.power} W` : "Awaiting Hardware"}</span>
          </div>

          <div style={styles.profileInfoItemDark}>
            <IndianRupee size={16} />
            <span>Energy: {liveMeterData.energy !== null ? `${liveMeterData.energy} kWh` : "Awaiting Hardware"}</span>
          </div>
        </div>
      </div>
      <div style={{ ...styles.profileCardDark, marginBottom: "18px" }}>
  <h2 style={styles.panelTitle}>Add New Device</h2>

  <div style={{ display: "grid", gap: "10px", marginTop: "10px" }}>
    <input
      placeholder="Device Name"
      value={newDevice.name}
      onChange={(e) => setNewDevice({ ...newDevice, name: e.target.value })}
      style={styles.input}
    />

    <input
      placeholder="Watts"
      value={newDevice.watts}
      onChange={(e) => setNewDevice({ ...newDevice, watts: e.target.value })}
      style={styles.input}
    />

    <input
      placeholder="Hours per Day"
      value={newDevice.hoursPerDay}
      onChange={(e) =>
        setNewDevice({ ...newDevice, hoursPerDay: e.target.value })
      }
      style={styles.input}
    />

    <input
      placeholder="Room"
      value={newDevice.room}
      onChange={(e) => setNewDevice({ ...newDevice, room: e.target.value })}
      style={styles.input}
    />

    <button onClick={addDevice} style={styles.primaryButton}>
      + Add Device
    </button>
  </div>
</div>


      <div style={styles.deviceGrid}>
        {updatedDevices.length === 0 ? (
          <div style={{ ...styles.emptyHistoryBox, gridColumn: "1 / -1", textAlign: "center", padding: "40px" }}>
            <Cpu size={32} style={{ opacity: 0.5, marginBottom: "12px" }} />
            <p>No devices connected. Please connect your hardware to display devices.</p>
          </div>
        ) : (
          updatedDevices.map((device) => {
            const DeviceIcon = device.icon;

            return (
            <div key={device.id} style={styles.deviceCardDark}>
              <div style={styles.deviceTop}>
                <div style={styles.deviceTitleWrap}>
                  <div style={styles.deviceIconBoxDark}>
                    <DeviceIcon size={20} />
                  </div>
                  <div>
                    <h3 style={styles.deviceNameDark}>{device.name}</h3>
                    <p style={styles.deviceRoomDark}>{device.room}</p>
                  </div>
                </div>

                <button
                  onClick={() => toggleDevice(device.id)}
                  style={{
                    ...styles.toggleButtonDark,
                    background: device.isOn
                      ? "linear-gradient(135deg, #DA5B01, #F58B39)"
                      : "#262626",
                    color: device.isOn ? "#FFFFFF" : "#C9C9C9",
                  }}
                >
                  {device.isOn ? <Power size={16} /> : <PowerOff size={16} />}
                  <span>{device.isOn ? "ON" : "OFF"}</span>
                </button>
              </div>

              <div style={styles.deviceInfoGrid}>
                <div style={styles.infoBoxDark}>
                  <span style={styles.infoLabelDark}>Power</span>
                  <strong style={styles.infoValueDark}>{device.livePower} W</strong>
                </div>
                <div style={styles.infoBoxDark}>
                  <span style={styles.infoLabelDark}>Current</span>
                  <strong style={styles.infoValueDark}>{device.current} A</strong>
                </div>
                <div style={styles.infoBoxDark}>
                  <span style={styles.infoLabelDark}>Units</span>
                  <strong style={styles.infoValueDark}>{device.energyKwh} kWh</strong>
                </div>
                <div style={styles.infoBoxDark}>
                  <span style={styles.infoLabelDark}>Cost</span>
                  <strong style={styles.infoValueDark}>₹{device.cost}</strong>
                </div>
              </div>
            </div>
          );
          })
        )}
      </div>
    </>
  );

  const renderBilling = () => {
    // Show message if no devices are connected
    if (devices.length === 0 || totals.monthlyUnits === 0) {
      return (
        <>
          <div style={styles.topHero}>
            <div>
              <div style={styles.smallMuted}>Billing Center</div>
              <h1 style={styles.dashboardTitle}>Electricity Bill Summary</h1>
              <p style={styles.dashboardSubtitle}>
                View your complete monthly bill details including units consumed, tariff, tax, fixed charge, and final payable amount.
              </p>
            </div>
            <div style={styles.heroBadgeDark}>Billing Details</div>
          </div>

          <div style={{ ...styles.emptyHistoryBox, textAlign: "center", padding: "60px 20px", marginTop: "40px" }}>
            <Receipt size={48} style={{ opacity: 0.5, marginBottom: "18px" }} />
            <p style={{ fontSize: "16px", color: "#B2B2B2" }}>No devices connected yet.</p>
            <p style={{ fontSize: "14px", color: "#8E8E8E", marginTop: "8px" }}>Connect your hardware to start viewing your electricity bill.</p>
          </div>
        </>
      );
    }

    return (
    <>
      <div style={styles.topHero}>
        <div>
          <div style={styles.smallMuted}>Billing Center</div>
          <h1 style={styles.dashboardTitle}>Electricity Bill Summary</h1>
          <p style={styles.dashboardSubtitle}>
            View your complete monthly bill details including units consumed, tariff, tax, fixed charge, and final payable amount.
          </p>
        </div>
        <div style={styles.heroBadgeDark}>Billing Details</div>
      </div>

      <div style={styles.billingTopGrid}>
        <div style={styles.billHighlightCard}>
          <div style={styles.billHighlightHeader}>
            <Receipt size={22} />
            <span>Current Payable Bill</span>
          </div>
          <div style={styles.billAmount}>₹{totals.totalBill}</div>
          <div style={styles.qrBox}>
  <QRCodeCanvas
    value={`upi://pay?pa=yourupiid@upi&pn=SmartEnergy&am=${totals.totalBill}&cu=INR`}
    size={150}
    bgColor="#ffffff"
    fgColor="#000000"
  />
  <p style={styles.qrText}>Scan to Pay Bill</p>
</div>
          <div style={styles.billSubText}>Due for monthly billing cycle</div>

          <button
            onClick={handlePayBill}
            disabled={billingStatus === "Paid"}
            style={{
              ...styles.payButton,
              opacity: billingStatus === "Paid" ? 0.6 : 1,
              cursor: billingStatus === "Paid" ? "not-allowed" : "pointer",
            }}
          >
            <CreditCard size={18} />
            {billingStatus === "Paid" ? "Bill Already Paid" : "Pay Monthly Bill"}
          </button>
        </div>

        <div style={styles.billMiniCard}>
          <CalendarDays size={20} />
          <div>
            <div style={styles.billMiniLabel}>Billing Period</div>
            <div style={styles.billMiniValue}>MONTH</div>
          </div>
        </div>

        <div style={styles.billMiniCard}>
          <BatteryCharging size={20} />
          <div>
            <div style={styles.billMiniLabel}>Units Used</div>
            <div style={styles.billMiniValue}>{totals.monthlyUnits} kWh</div>
          </div>
        </div>

        <div style={styles.billMiniCard}>
          <CreditCard size={20} />
          <div>
            <div style={styles.billMiniLabel}>Tariff</div>
            <div style={styles.billMiniValue}>₹{TARIFF_PER_UNIT}/kWh</div>
          </div>
        </div>
      </div>

      <div style={styles.billingMainGrid}>
        <div style={styles.profileCardDark}>
          <div style={styles.panelHeaderRow}>
            <h2 style={styles.panelTitle}>Bill Breakdown</h2>
            <span style={styles.orangeDot} />
          </div>

          <div style={styles.billBreakdownList}>
            <div style={styles.billRow}>
              <span>Energy Charges</span>
              <strong>₹{totals.subtotal}</strong>
            </div>
            <div style={styles.billRow}>
              <span>Fixed Charges</span>
              <strong>₹{totals.fixedCharge}</strong>
            </div>
            <div style={styles.billRow}>
              <span>Tax (5%)</span>
              <strong>₹{totals.tax}</strong>
            </div>
            <div style={{ ...styles.billRow, ...styles.billRowTotal }}>
              <span>Total Payable</span>
              <strong>₹{totals.totalBill}</strong>
            </div>
          </div>
        </div>

        <div style={styles.profileCardDark}>
          <div style={styles.panelHeaderRow}>
            <h2 style={styles.panelTitle}>Consumer Billing Info</h2>
            <span style={styles.orangeDot} />
          </div>

          <div style={styles.profileInfoList}>
            <div style={styles.profileInfoItemDark}>
              <User size={16} />
              <span>{currentUser?.name || "-"}</span>
            </div>
            <div style={styles.profileInfoItemDark}>
              <KeyRound size={16} />
              <span>Service No: {currentUser?.serviceNumber || "-"}</span>
            </div>
            <div style={styles.profileInfoItemDark}>
              <MapPin size={16} />
              <span>{currentUser?.address || "-"}</span>
            </div>
            <div style={styles.profileInfoItemDark}>
              {billingStatus === "Paid" ? <CheckCircle2 size={16} /> : <FileText size={16} />}
              <span>Status: {billingStatus}</span>
            </div>
          </div>
        </div>
      </div>

      <div style={{ ...styles.profileCardDark, marginTop: "18px" }}>
        <div style={styles.panelHeaderRow}>
          <h2 style={styles.panelTitle}>Payment History</h2>
          <span style={styles.orangeDot} />
        </div>

        {paymentHistory.length === 0 ? (
          <div style={styles.emptyHistoryBox}>No bill payments yet.</div>
        ) : (
          <div style={styles.historyTableWrap}>
            {paymentHistory.map((item) => (
              <div key={item.id} style={styles.historyRow}>
                <div style={styles.historyCell}>
                  <span style={styles.historyLabel}>Date</span>
                  <strong style={styles.historyValue}>{item.date}</strong>
                </div>

                <div style={styles.historyCell}>
                  <span style={styles.historyLabel}>Service No</span>
                  <strong style={styles.historyValue}>{item.serviceNumber}</strong>
                </div>

                <div style={styles.historyCell}>
                  <span style={styles.historyLabel}>Units</span>
                  <strong style={styles.historyValue}>{item.units} kWh</strong>
                </div>

                <div style={styles.historyCell}>
                  <span style={styles.historyLabel}>Amount</span>
                  <strong style={styles.historyValue}>₹{item.amount}</strong>
                </div>

                <div style={styles.historyCell}>
                  <span style={styles.historyLabel}>Method</span>
                  <strong style={styles.historyValue}>{item.paymentMethod}</strong>
                </div>

                <div style={styles.historyCell}>
                  <span style={styles.historyLabel}>Status</span>
                  <strong style={styles.historyPaid}>{item.status}</strong>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {showPaymentOptions && (
  <div style={styles.paymentOverlay}>
    <div style={styles.paymentModal}>
      <h2 style={styles.paymentTitle}>Choose Payment Method</h2>
      <p style={styles.paymentSub}>
        Select how you want to pay ₹{totals.totalBill}
      </p>

      <button
        style={styles.paymentOption}
        onClick={() => completePayment("Credit Card")}
      >
        Credit Card
      </button>

      <button
        style={styles.paymentOption}
        onClick={() => completePayment("Debit Card")}
      >
        Debit Card
      </button>

      <button
        style={styles.paymentOption}
        onClick={() => completePayment("PhonePe / UPI")}
      >
        PhonePe / UPI
      </button>

      <button
        style={styles.cancelPayment}
        onClick={() => setShowPaymentOptions(false)}
      >
        Cancel
      </button>
    </div>
  </div>
)}
    </>
    );
  };

  const renderProfile = () => (
    <>
      <div style={styles.topHero}>
        <div>
          <div style={styles.smallMuted}>Account</div>
          <h1 style={styles.dashboardTitle}>Profile</h1>
          <p style={styles.dashboardSubtitle}>
            Manage user information, service details, and account settings.
          </p>
        </div>
        <div style={styles.heroBadgeDark}>Account Details</div>
      </div>

      <div style={styles.profileGrid}>
        <div style={styles.profileCardDark}>
          <div style={styles.profileAvatarDark}>
            {currentUser?.name?.charAt(0)?.toUpperCase() || "U"}
          </div>
          <h2 style={styles.profileNameDark}>{currentUser?.name || "User"}</h2>
          <p style={styles.profileRoleDark}>Smart Energy Consumer</p>

          <div style={styles.profileInfoList}>
            <div style={styles.profileInfoItemDark}>
              <Mail size={16} />
              <span>{currentUser?.email || "-"}</span>
            </div>
            <div style={styles.profileInfoItemDark}>
              <Phone size={16} />
              <span>{currentUser?.mobile || "-"}</span>
            </div>
            <div style={styles.profileInfoItemDark}>
              <MapPin size={16} />
              <span>{currentUser?.address || "-"}</span>
            </div>
            <div style={styles.profileInfoItemDark}>
              <KeyRound size={16} />
              <span>Service No: {currentUser?.serviceNumber || "-"}</span>
            </div>
          </div>
        </div>

        <div style={styles.profileCardDark}>
          <h2 style={styles.panelTitle}>Settings</h2>
          <div style={styles.settingsList}>
            <div style={styles.settingsItemDark}>
              <Settings size={18} />
              <span>Notification Settings</span>
            </div>
            <div style={styles.settingsItemDark}>
              <Settings size={18} />
              <span>Billing Preferences</span>
            </div>
            <div style={styles.settingsItemDark}>
              <Settings size={18} />
              <span>Device Sync Settings</span>
            </div>
            <div style={styles.settingsItemDark}>
              <LogOut size={18} />
              <button onClick={handleLogout} style={styles.inlineButtonDark}>
                Logout
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );

  const renderDashboardContent = () => {
    switch (activeTab) {
      case "Home":
        return renderHome();
      case "Stats":
        return renderStats();
      case "Devices":
        return renderDevices();
      case "Billing":
        return renderBilling();
      case "Profile":
        return renderProfile();
      default:
        return renderHome();
    }
  };

  const renderDashboard = () => (
    <div style={styles.page}>
      <div style={styles.mainLayout}>
        <div style={styles.sideNav}>
          <div style={styles.sideNavHeader}>
            <div style={styles.logoBox}>
              <Zap size={20} />
            </div>
            <div>
              <h2 style={styles.sideNavTitle}>Helio</h2>
              <p style={styles.sideNavSubTitle}>Energy System</p>
            </div>
          </div>

          <div style={styles.userBox}>
            <div style={styles.userCircle}>
              {currentUser?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>
            <div>
              <div style={styles.userName}>{currentUser?.name || "User"}</div>
              <div style={styles.userSmall}>Service No: {currentUser?.serviceNumber || "-"}</div>
            </div>
          </div>

          <div style={styles.sideNavMenu}>
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.name;

              return (
                <button
                  key={tab.name}
                  onClick={() => setActiveTab(tab.name)}
                  style={{
                    ...styles.sideNavButton,
                    ...(isActive ? styles.sideNavButtonActive : {}),
                  }}
                >
                  <Icon size={19} />
                  <span>{tab.name}</span>
                </button>
              );
            })}
          </div>

          <button onClick={handleLogout} style={styles.logoutButton}>
            <LogOut size={18} />
            Logout
          </button>
        </div>

        <div style={styles.contentArea}>
          <div style={styles.appCard}>{renderDashboardContent()}</div>
        </div>
      </div>
    </div>
  );

  if (appScreen === "register") return renderRegisterPage();
  if (appScreen === "login") return renderLoginPage();
  return renderDashboard();
}

  const styles = {
  qrBox: {
  marginTop: "18px",
  background: "#FFFFFF",
  borderRadius: "18px",
  padding: "16px",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "10px",
},

qrText: {
  margin: 0,
  color: "#111111",
  fontWeight: "bold",
  fontSize: "14px",
},
  authPage: {
    minHeight: "100vh",
    background: "radial-gradient(circle at top left, #3A1D0D 0%, #121212 35%, #080808 100%)",
    padding: "28px",
    boxSizing: "border-box",
    fontFamily: "Arial, sans-serif",
  },
  authShell: {
    maxWidth: "1400px",
    margin: "0 auto",
    minHeight: "calc(100vh - 56px)",
    display: "grid",
    gridTemplateColumns: "1.1fr 0.9fr",
    gap: "24px",
  },
  authShellLogin: {
    maxWidth: "520px",
    margin: "0 auto",
    minHeight: "calc(100vh - 56px)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  authLeftPanel: {
    background: "linear-gradient(135deg, rgba(218,91,1,0.18), rgba(255,255,255,0.03))",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: "34px",
    padding: "48px",
    color: "#F5F5F5",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    boxShadow: "0 20px 60px rgba(0,0,0,0.35)",
  },
  heroBadge: {
    display: "inline-flex",
    alignItems: "center",
    width: "fit-content",
    padding: "10px 16px",
    borderRadius: "999px",
    background: "rgba(218,91,1,0.18)",
    border: "1px solid rgba(218,91,1,0.35)",
    color: "#FFB26B",
    fontSize: "13px",
    fontWeight: "bold",
    marginBottom: "18px",
  },
  heroTitle: {
    fontSize: "52px",
    lineHeight: "1.08",
    margin: "0 0 16px 0",
    color: "#F5F5F5",
    maxWidth: "600px",
  },
  heroText: {
    margin: 0,
    color: "#AFAFAF",
    lineHeight: "1.8",
    fontSize: "16px",
    maxWidth: "560px",
  },
  heroStats: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "14px",
    marginTop: "34px",
  },
  heroStatCard: {
    background: "rgba(255,255,255,0.04)",
    border: "1px solid rgba(255,255,255,0.06)",
    borderRadius: "22px",
    padding: "18px 16px",
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    color: "#F5F5F5",
  },
  authCard: {
    background: "#101010",
    border: "1px solid #1E1E1E",
    borderRadius: "34px",
    padding: "34px",
    boxShadow: "0 20px 60px rgba(0,0,0,0.45)",
    color: "#F5F5F5",
  },
  authCardSmall: {
    width: "100%",
    background: "#101010",
    border: "1px solid #1E1E1E",
    borderRadius: "34px",
    padding: "34px",
    boxShadow: "0 20px 60px rgba(0,0,0,0.45)",
    color: "#F5F5F5",
  },
  authHeader: {
    marginBottom: "24px",
  },
  brandPill: {
    display: "inline-flex",
    alignItems: "center",
    gap: "8px",
    padding: "8px 14px",
    borderRadius: "999px",
    background: "rgba(218,91,1,0.12)",
    color: "#FFB26B",
    border: "1px solid rgba(218,91,1,0.24)",
    fontWeight: "bold",
    fontSize: "13px",
    marginBottom: "18px",
  },
  authTitle: {
    margin: 0,
    color: "#F5F5F5",
    fontSize: "32px",
  },
  authSubtitle: {
    margin: "8px 0 0 0",
    color: "#9F9F9F",
    fontSize: "15px",
    lineHeight: "1.6",
  },
  form: {
    display: "grid",
    gap: "16px",
  },
  inputGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "16px",
  },
  inputGroup: {
    display: "grid",
    gap: "8px",
  },
  label: {
    color: "#B7B7B7",
    fontSize: "13px",
    fontWeight: "bold",
  },
  input: {
    background: "#171717",
    border: "1px solid #2A2A2A",
    color: "#F5F5F5",
    padding: "14px 16px",
    borderRadius: "16px",
    fontSize: "15px",
    outline: "none",
    boxSizing: "border-box",
  },
  primaryButton: {
    background: "linear-gradient(135deg, #DA5B01, #F58B39)",
    border: "none",
    color: "#FFFFFF",
    padding: "14px 18px",
    borderRadius: "16px",
    fontWeight: "bold",
    fontSize: "15px",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    boxShadow: "0 12px 30px rgba(218,91,1,0.28)",
  },
  secondaryButton: {
    background: "#1A1A1A",
    border: "1px solid #2A2A2A",
    boxShadow: "none",
    color: "#F5F5F5",
  },
  maskBox: {
    background: "rgba(255,255,255,0.04)",
    border: "1px solid rgba(255,255,255,0.08)",
    color: "#F5F5F5",
    padding: "12px 14px",
    borderRadius: "14px",
    fontSize: "14px",
  },
  messageBox: {
    background: "rgba(218,91,1,0.10)",
    border: "1px solid rgba(218,91,1,0.25)",
    color: "#FFB26B",
    padding: "14px 16px",
    borderRadius: "16px",
    fontSize: "14px",
  },
  recaptchaBox: {
    minHeight: "78px",
    marginTop: "8px",
  },
  switchText: {
    margin: 0,
    textAlign: "center",
    color: "#9F9F9F",
  },
  linkButton: {
    background: "transparent",
    border: "none",
    color: "#FFB26B",
    cursor: "pointer",
    fontWeight: "bold",
    padding: 0,
  },
  page: {
    minHeight: "100vh",
    background: "radial-gradient(circle at top left, #2A140A 0%, #0E0E0E 32%, #050505 100%)",
    padding: "22px",
    boxSizing: "border-box",
    fontFamily: "Arial, sans-serif",
  },
  mainLayout: {
    display: "flex",
    gap: "20px",
    alignItems: "stretch",
  },
  sideNav: {
    width: "250px",
    minHeight: "calc(100vh - 44px)",
    background: "rgba(18,18,18,0.92)",
    border: "1px solid #1F1F1F",
    borderRadius: "30px",
    padding: "18px",
    boxSizing: "border-box",
    boxShadow: "0 18px 50px rgba(0,0,0,0.35)",
    display: "flex",
    flexDirection: "column",
  },
  sideNavHeader: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "8px 6px 18px 6px",
  },
  logoBox: {
    width: "46px",
    height: "46px",
    borderRadius: "16px",
    background: "linear-gradient(135deg, #DA5B01, #F58B39)",
    color: "#FFFFFF",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  sideNavTitle: {
    margin: 0,
    color: "#F5F5F5",
    fontSize: "18px",
  },
  sideNavSubTitle: {
    margin: "4px 0 0 0",
    color: "#8E8E8E",
    fontSize: "12px",
  },
  userBox: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    padding: "14px",
    background: "#171717",
    border: "1px solid #232323",
    borderRadius: "20px",
    marginBottom: "18px",
  },
  userCircle: {
    width: "42px",
    height: "42px",
    borderRadius: "50%",
    background: "linear-gradient(135deg, #DA5B01, #F58B39)",
    color: "#FFFFFF",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: "bold",
  },
  userName: {
    color: "#F5F5F5",
    fontSize: "14px",
    fontWeight: "bold",
  },
  userSmall: {
    color: "#8E8E8E",
    fontSize: "12px",
    marginTop: "2px",
  },
  sideNavMenu: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },
  sideNavButton: {
    border: "none",
    background: "transparent",
    color: "#8E8E8E",
    borderRadius: "18px",
    padding: "14px 16px",
    fontSize: "15px",
    fontWeight: "bold",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    textAlign: "left",
  },
  sideNavButtonActive: {
    background: "linear-gradient(135deg, rgba(218,91,1,0.22), rgba(245,139,57,0.12))",
    color: "#FFFFFF",
    border: "1px solid rgba(218,91,1,0.22)",
  },
  logoutButton: {
    marginTop: "auto",
    borderRadius: "18px",
    padding: "14px 16px",
    background: "#191919",
    color: "#FFB26B",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "10px",
    fontWeight: "bold",
    border: "1px solid #272727",
  },
  contentArea: {
    flex: 1,
  },
  appCard: {
    minHeight: "calc(100vh - 44px)",
    background: "rgba(14,14,14,0.95)",
    border: "1px solid #1F1F1F",
    borderRadius: "34px",
    padding: "28px",
    boxSizing: "border-box",
    boxShadow: "0 18px 60px rgba(0,0,0,0.34)",
  },
  topHero: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "16px",
    flexWrap: "wrap",
    marginBottom: "20px",
  },
  smallMuted: {
    color: "#8E8E8E",
    fontSize: "13px",
    marginBottom: "6px",
  },
  dashboardTitle: {
    margin: 0,
    fontSize: "36px",
    color: "#F5F5F5",
    lineHeight: "1.1",
  },
  dashboardSubtitle: {
    margin: "10px 0 0 0",
    color: "#9B9B9B",
    fontSize: "15px",
    lineHeight: "1.7",
    maxWidth: "720px",
  },
  heroBadgeDark: {
    background: "rgba(218,91,1,0.12)",
    border: "1px solid rgba(218,91,1,0.26)",
    color: "#FFB26B",
    borderRadius: "999px",
    padding: "10px 16px",
    fontWeight: "bold",
    fontSize: "13px",
  },
  rangeRow: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap",
    marginBottom: "22px",
  },
  rangeButton: {
    background: "#171717",
    border: "1px solid #252525",
    color: "#A8A8A8",
    borderRadius: "16px",
    padding: "11px 18px",
    cursor: "pointer",
    fontWeight: "bold",
  },
  rangeButtonActive: {
    background: "linear-gradient(135deg, #DA5B01, #F58B39)",
    color: "#FFFFFF",
    border: "1px solid transparent",
  },
  cardGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "16px",
    marginBottom: "22px",
  },
  statCard: {
    position: "relative",
    overflow: "hidden",
    background: "linear-gradient(180deg, #161616 0%, #101010 100%)",
    border: "1px solid #232323",
    borderRadius: "26px",
    padding: "20px",
    minHeight: "150px",
  },
  statGlow: {
    position: "absolute",
    width: "160px",
    height: "160px",
    borderRadius: "50%",
    right: "-40px",
    top: "-40px",
    background: "radial-gradient(circle, rgba(218,91,1,0.18), rgba(218,91,1,0))",
    pointerEvents: "none",
  },
  statTop: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    position: "relative",
    zIndex: 1,
  },
  statIconWrap: {
    width: "44px",
    height: "44px",
    borderRadius: "14px",
    background: "rgba(218,91,1,0.14)",
    color: "#FFB26B",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  statMini: {
    color: "#B2B2B2",
    fontSize: "14px",
    fontWeight: "bold",
  },
  statBigValue: {
    marginTop: "18px",
    color: "#F5F5F5",
    fontSize: "34px",
    fontWeight: "bold",
    position: "relative",
    zIndex: 1,
  },
  statSub: {
    marginTop: "8px",
    color: "#8D8D8D",
    fontSize: "14px",
    position: "relative",
    zIndex: 1,
  },
  homeInfoGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
    gap: "18px",
  },
  darkPanelLarge: {
    background: "#121212",
    border: "1px solid #232323",
    borderRadius: "26px",
    padding: "22px",
  },
  panelHeaderRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "18px",
  },
  panelTitle: {
    margin: 0,
    color: "#F5F5F5",
    fontSize: "22px",
  },
  orangeDot: {
    width: "10px",
    height: "10px",
    borderRadius: "50%",
    background: "#DA5B01",
    display: "inline-block",
  },
  summaryGridDark: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "14px",
  },
  summaryCardDark: {
    background: "#181818",
    border: "1px solid #252525",
    borderRadius: "20px",
    padding: "18px",
  },
  summaryLabelDark: {
    display: "block",
    color: "#8F8F8F",
    fontSize: "13px",
    marginBottom: "10px",
  },
  summaryValueDark: {
    color: "#F5F5F5",
    fontSize: "24px",
  },
  quickStatusGrid: {
    display: "grid",
    gap: "12px",
  },
  quickStatusCardDark: {
    background: "#181818",
    border: "1px solid #252525",
    color: "#F5F5F5",
    borderRadius: "18px",
    padding: "14px 16px",
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },
  chartGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))",
    gap: "18px",
  },
  chartCardDark: {
    background: "#121212",
    border: "1px solid #232323",
    borderRadius: "26px",
    padding: "22px",
  },
  legendWrap: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    marginTop: "12px",
  },
  legendDot: {
    width: "10px",
    height: "10px",
    borderRadius: "50%",
    display: "inline-block",
  },
  legendItemDark: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    background: "#181818",
    border: "1px solid #252525",
    borderRadius: "999px",
    padding: "8px 12px",
  },
  legendTextDark: {
    color: "#CFCFCF",
    fontSize: "13px",
  },
  deviceGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
    gap: "18px",
  },
  deviceCardDark: {
    background: "#121212",
    border: "1px solid #232323",
    borderRadius: "26px",
    padding: "20px",
  },
  deviceTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "12px",
    marginBottom: "16px",
  },
  deviceTitleWrap: {
    display: "flex",
    gap: "12px",
    alignItems: "center",
  },
  deviceIconBoxDark: {
    width: "46px",
    height: "46px",
    borderRadius: "16px",
    background: "rgba(218,91,1,0.10)",
    color: "#FFB26B",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  deviceNameDark: {
    margin: 0,
    color: "#F5F5F5",
    fontSize: "20px",
  },
  deviceRoomDark: {
    margin: "5px 0 0 0",
    color: "#8E8E8E",
    fontSize: "13px",
  },
  toggleButtonDark: {
    border: "none",
    borderRadius: "14px",
    padding: "10px 14px",
    cursor: "pointer",
    fontWeight: "bold",
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  deviceInfoGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, 1fr)",
    gap: "12px",
  },
  infoBoxDark: {
    background: "#181818",
    border: "1px solid #252525",
    borderRadius: "18px",
    padding: "14px",
  },
  infoLabelDark: {
    display: "block",
    fontSize: "12px",
    color: "#8E8E8E",
    marginBottom: "6px",
  },
  infoValueDark: {
    fontSize: "17px",
    color: "#F5F5F5",
  },
  profileGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
    gap: "18px",
  },
  profileCardDark: {
    background: "#121212",
    border: "1px solid #232323",
    borderRadius: "26px",
    padding: "24px",
  },
  profileAvatarDark: {
    width: "78px",
    height: "78px",
    borderRadius: "50%",
    background: "linear-gradient(135deg, #DA5B01, #F58B39)",
    color: "#FFFFFF",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "30px",
    fontWeight: "bold",
    marginBottom: "16px",
  },
  profileNameDark: {
    margin: 0,
    color: "#F5F5F5",
    fontSize: "28px",
  },
  profileRoleDark: {
    margin: "8px 0 20px 0",
    color: "#8E8E8E",
  },
  profileInfoList: {
    display: "grid",
    gap: "12px",
  },
  profileInfoItemDark: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    background: "#181818",
    border: "1px solid #252525",
    borderRadius: "18px",
    padding: "14px 16px",
    color: "#D5D5D5",
  },
  settingsList: {
    display: "grid",
    gap: "12px",
    marginTop: "18px",
  },
  settingsItemDark: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    background: "#181818",
    border: "1px solid #252525",
    borderRadius: "18px",
    padding: "14px 16px",
    color: "#D5D5D5",
  },
  inlineButtonDark: {
    background: "transparent",
    border: "none",
    color: "#F5F5F5",
    fontWeight: "bold",
    cursor: "pointer",
    padding: 0,
  },
  billingTopGrid: {
    display: "grid",
    gridTemplateColumns: "1.4fr 1fr 1fr 1fr",
    gap: "16px",
    marginBottom: "18px",
  },
  billHighlightCard: {
    background: "linear-gradient(135deg, rgba(218,91,1,0.20), rgba(245,139,57,0.08))",
    border: "1px solid rgba(218,91,1,0.20)",
    borderRadius: "26px",
    padding: "24px",
  },
  billHighlightHeader: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    color: "#FFB26B",
    fontWeight: "bold",
    marginBottom: "18px",
  },
  billAmount: {
    color: "#FFFFFF",
    fontSize: "40px",
    fontWeight: "bold",
  },
  billSubText: {
    marginTop: "8px",
    color: "#B2B2B2",
    fontSize: "14px",
  },
  payButton: {
    marginTop: "20px",
    width: "100%",
    border: "none",
    borderRadius: "16px",
    padding: "14px 18px",
    background: "linear-gradient(135deg, #DA5B01, #F58B39)",
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: "15px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
  },
  billMiniCard: {
    background: "#121212",
    border: "1px solid #232323",
    borderRadius: "22px",
    padding: "18px",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    color: "#F5F5F5",
  },
  billMiniLabel: {
    color: "#8E8E8E",
    fontSize: "13px",
    marginBottom: "6px",
  },
  billMiniValue: {
    color: "#F5F5F5",
    fontWeight: "bold",
    fontSize: "18px",
  },
  billingMainGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "18px",
  },
  billBreakdownList: {
    display: "grid",
    gap: "12px",
  },
  billRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    background: "#181818",
    border: "1px solid #252525",
    borderRadius: "18px",
    padding: "16px",
    color: "#D5D5D5",
  },
  billRowTotal: {
    background: "rgba(218,91,1,0.10)",
    border: "1px solid rgba(218,91,1,0.20)",
    color: "#FFFFFF",
  },
  emptyHistoryBox: {
    background: "#181818",
    border: "1px solid #252525",
    borderRadius: "18px",
    padding: "18px",
    color: "#AFAFAF",
    fontSize: "14px",
  },
  historyTableWrap: {
    display: "grid",
    gap: "12px",
  },
  historyRow: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
    gap: "12px",
    background: "#181818",
    border: "1px solid #252525",
    borderRadius: "18px",
    padding: "16px",
  },
  historyCell: {
    display: "grid",
    gap: "6px",
  },
  historyLabel: {
    fontSize: "12px",
    color: "#8E8E8E",
  },
  historyValue: {
    fontSize: "14px",
    color: "#F5F5F5",
  },
  historyPaid: {
    fontSize: "14px",
    color: "#FFB26B",
  },
};

export default App;