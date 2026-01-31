import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  getTodayEthiopian,
  ethiopianToGregorian,
  gregorianToEthiopian,
  getEthiopianMonthName,
  getDaysInEthiopianMonth
} from '../../utils/ethiopian';
import type { EthiopianDate } from '../../utils/ethiopian';

// Telegram WebApp types
declare global {
  interface Window {
    Telegram?: {
      WebApp: any;
    };
  }
}

interface TelegramUser {
  _id: string;
  firstName: string;
  fatherName?: string;
  grandfatherName?: string;
  phone: string;
  role: string;
  walletDebt?: number;
  fin?: string;
  isPhoneVerified?: boolean;
}

interface Service {
  _id: string;
  name: string;
  subCity: string;
  woreda: string;
  category: string;
  bookingFee: number;
  address?: string;
  deskCount?: number;
  slotInterval?: number;
}

interface Appointment {
  _id: string;
  queueNumber: number;
  appointmentDate: string;
  status: string;
  serviceId: {
    name: string;
    subCity: string;
    woreda: string;
  };
}

// Helper to get API URL with fallback
const getApiUrl = () => import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export default function TelegramApp() {
  const { t } = useTranslation();
  const [tg, setTg] = useState<any>(null);
  const [user, setUser] = useState<TelegramUser | null>(null);
  const [phone, setPhone] = useState('');
  const [isLinked, setIsLinked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [services, setServices] = useState<Service[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selectedSubCity, setSelectedSubCity] = useState('');
  const [selectedWoreda, setSelectedWoreda] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedEthiopianDate, setSelectedEthiopianDate] = useState<EthiopianDate | null>(null);
  const [selectedTime, setSelectedTime] = useState('');
  const [availableSlots, setAvailableSlots] = useState<Array<{time: string; available: boolean; capacity: number; booked: number}>>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [view, setView] = useState<'services' | 'booking' | 'appointments'>('services');

  useEffect(() => {
    // Initialize Telegram WebApp
    const telegram = window.Telegram?.WebApp;
    if (!telegram) {
      setError('Please open this app from Telegram');
      setLoading(false);
      return;
    }

    telegram.ready();
    telegram.expand();
    telegram.MainButton.hide();
    setTg(telegram);

    // Check if already linked
    checkLinkStatus(telegram.initData);
  }, []);

  const checkLinkStatus = async (initData: string) => {
    try {
      if (!initData) {
        console.warn('No initData provided');
        setLoading(false);
        return;
      }

      const apiUrl = getApiUrl();
      const response = await fetch(`${apiUrl}/telegram/user-info`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData })
      });

      if (!response.ok) {
        throw new Error('Failed to check link status');
      }

      const data = await response.json();

      if (data.linkedUser) {
        setIsLinked(true);
        setUser(data.linkedUser);
        await loadServices();
        await loadAppointments(initData);
      }
    } catch (error: any) {
      console.error('Check link error:', error);
      setError('Failed to check account status');
    } finally {
      setLoading(false);
    }
  };

  const handleLinkAccount = async () => {
    if (!phone || !tg) return;

    // Validate Ethiopian phone number format: 10 digits starting with 09 or 07
    const normalizedPhone = phone.trim();

    if (normalizedPhone.length !== 10) {
      setError('የስልክ ቁጥር 10 አሃዞች መሆን አለበት • Phone number must be 10 digits\n\nምሳሌ • Example: 0912345678');
      tg.showAlert('⚠️ ልክ ያልሆነ ቁጥር • Invalid phone number!\n\n10 አሃዞች መሆን አለበት።');
      return;
    }

    if (!normalizedPhone.startsWith('09') && !normalizedPhone.startsWith('07')) {
      setError('የስልክ ቁጥር በ09 ወይም በ07 መጀመር አለበት • Phone number must start with 09 or 07\n\nምሳሌ • Example: 0912345678 or 0711223344');
      tg.showAlert('⚠️ ልክ ያልሆነ ቁጥር • Invalid phone number!\n\nበ09 ወይም በ07 መጀመር አለበት።');
      return;
    }

    if (!/^\d{10}$/.test(normalizedPhone)) {
      setError('የስልክ ቁጥር ቁጥሮች ብቻ መያዝ አለበት • Phone number must contain only digits\n\nምሳሌ • Example: 0912345678');
      tg.showAlert('⚠️ ልክ ያልሆነ ቁጥር • Invalid phone number!');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const apiUrl = getApiUrl();
      const response = await fetch(`${apiUrl}/telegram/link-account`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          initData: tg.initData,
          phone: normalizedPhone
        })
      });

      const data = await response.json();

      if (response.ok) {
        setIsLinked(true);
        setUser(data.user);
        tg.showAlert('✅ Account linked successfully!');
        await loadServices();
        await loadAppointments(tg.initData);
      } else {
        // Handle specific error cases
        if (data.message === 'ACCOUNT_NOT_FOUND' || data.requiresWebRegistration) {
          setError('ACCOUNT_NOT_FOUND');
          tg.showAlert('መለያ የለም\n\nበዚህ ስልክ ቁጥር መለያ አልተገኘም። አዲስ መለያ ለመክፈት በድረ-ገጽ ይመዝገቡ (teraye.com)');
        } else if (data.message === 'FIN_NOT_VERIFIED' || data.requiresFIN) {
          setError('FIN_NOT_VERIFIED');
          tg.showAlert('FIN ያረጋግጡ\n\nመለያዎ FIN ማረጋገጫ ያስፈልጋል። በድረ-ገጽ ይመዝገቡ (teraye.com)');
        } else if (data.message === 'INVALID_ACCOUNT_TYPE') {
          setError('INVALID_ACCOUNT_TYPE');
          tg.showAlert('የደንበኛ መለያ ብቻ\n\nይህ የሰራተኛ/አቅራቢ መለያ ነው። ቴሌግራም የደንበኛ መለያ ብቻ ነው።');
        } else {
          setError(data.error || data.message || 'Failed to link account');
          tg.showAlert('❌ ' + (data.error || data.message || 'Failed to link account'));
        }
      }
    } catch (error: any) {
      const errorMsg = error.message || 'Network error. Please try again.';
      setError(errorMsg);
      tg?.showAlert('❌ ' + errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const loadServices = async () => {
    try {
      const params = new URLSearchParams();
      if (selectedSubCity) params.append('subCity', selectedSubCity);
      if (selectedWoreda) params.append('woreda', selectedWoreda);
      if (selectedCategory) params.append('category', selectedCategory);

      const apiUrl = getApiUrl();
      const response = await fetch(`${apiUrl}/telegram/services?${params}`);

      if (!response.ok) {
        throw new Error('Failed to load services');
      }

      const data = await response.json();
      setServices(data.services || []);
    } catch (error: any) {
      console.error('Load services error:', error);
      if (tg) {
        tg.showAlert('Failed to load services');
      }
    }
  };

  const loadAppointments = async (initData: string) => {
    try {
      if (!initData) return;

      const apiUrl = getApiUrl();
      const response = await fetch(`${apiUrl}/telegram/my-appointments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData })
      });

      if (response.ok) {
        const data = await response.json();
        setAppointments(data.appointments || []);
      }
    } catch (error: any) {
      console.error('Load appointments error:', error);
    }
  };

  useEffect(() => {
    if (isLinked) {
      loadServices();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSubCity, selectedWoreda, selectedCategory, isLinked]);

  const handleSelectService = (service: Service) => {
    setSelectedService(service);
    setView('booking');

    // Set default date to tomorrow (Ethiopian calendar)
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowEthiopian = gregorianToEthiopian(tomorrow);

    setSelectedEthiopianDate(tomorrowEthiopian);
    setSelectedDate(tomorrow.toISOString().slice(0, 10));
    setSelectedTime('');

    // Load available slots for tomorrow
    loadAvailableSlots(service._id, tomorrow.toISOString().slice(0, 10));
  };

  const loadAvailableSlots = async (serviceId: string, date: string) => {
    try {
      setLoadingSlots(true);
      const apiUrl = getApiUrl();
      const response = await fetch(
        `${apiUrl}/telegram/available-slots?serviceId=${serviceId}&date=${date}`
      );

      if (response.ok) {
        const data = await response.json();
        setAvailableSlots(data.availableSlots || []);
      } else {
        setAvailableSlots([]);
      }
    } catch (error: any) {
      console.error('Load slots error:', error);
      setAvailableSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleEthiopianDateChange = (ethDate: EthiopianDate) => {
    setSelectedEthiopianDate(ethDate);
    setSelectedTime('');

    // Convert Ethiopian date to Gregorian for API
    const gregorianDate = ethiopianToGregorian(ethDate);
    const gregorianDateStr = gregorianDate.toISOString().slice(0, 10);
    setSelectedDate(gregorianDateStr);

    if (selectedService) {
      loadAvailableSlots(selectedService._id, gregorianDateStr);
    }
  };

  const handleBookNow = async () => {
    if (!selectedService || !selectedDate || !selectedTime || !tg) return;

    try {
      setBookingLoading(true);
      setError('');

      // Combine date and time
      const [hours, minutes] = selectedTime.split(':');
      const appointmentDateTime = new Date(selectedDate);
      appointmentDateTime.setHours(parseInt(hours), parseInt(minutes), 0, 0);

      const apiUrl = getApiUrl();
      const response = await fetch(`${apiUrl}/telegram/initialize-booking`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          initData: tg.initData,
          serviceId: selectedService._id,
          appointmentDate: appointmentDateTime.toISOString()
        })
      });

      const data = await response.json();

      if (response.ok && data.chapaCheckoutUrl) {
        // Open Chapa mobile payment page
        tg.openLink(data.chapaCheckoutUrl);

        tg.showAlert(`✅ ${data.message}\n\nክፍያውን ለማጠናቀቅ የተከፈተውን ገጽ ይጠቀሙ።\nUse the opened page to complete your payment.`);

        // Go back to services list
        setView('services');
        setSelectedService(null);

        // Reload appointments after delay (webhook will create appointment)
        setTimeout(() => {
          loadAppointments(tg.initData);
        }, 5000);
      } else {
        // Handle FIN verification requirement
        if (data.message === 'FIN_VERIFICATION_REQUIRED' || data.requiresFIN) {
          setError('FIN_VERIFICATION_REQUIRED');
          tg.showAlert('⚠️ FIN verification required!\n\nPlease verify your Fayda ID on the web before booking.');
          setView('services'); // Go back to services
        } else {
          setError(data.error || data.message || 'Failed to initialize booking');
          tg.showAlert('❌ ' + (data.error || data.message || 'Failed to initialize booking'));
        }
      }
    } catch (error: any) {
      const errorMsg = error.message || 'Failed to book appointment';
      setError(errorMsg);
      tg.showAlert('❌ ' + errorMsg);
    } finally {
      setBookingLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--tg-theme-bg-color)]">
        <div className="text-center">
          <div className="inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"></div>
          <div className="mt-4 text-[var(--tg-theme-text-color)]">{t('loading') || 'Loading...'}</div>
        </div>
      </div>
    );
  }

  if (error && !isLinked) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--tg-theme-bg-color)]">
        <div className="text-center">
          <div className="text-4xl mb-4">⚠️</div>
          <div className="text-[var(--tg-theme-text-color)] text-lg">{error}</div>
        </div>
      </div>
    );
  }

  if (!isLinked) {
    // Link phone screen - Bilingual welcome
    return (
      <div className="min-h-screen p-6 bg-[var(--tg-theme-bg-color)] text-[var(--tg-theme-text-color)]">
        <div className="max-w-md mx-auto">
          {/* Hero Section */}
          <div className="text-center mb-8">
            <div className="mb-4">
              <div className="text-6xl mb-3">🧍</div>
              <h1 className="text-3xl font-bold mb-2">ተራ • Tera</h1>
              <p className="text-sm opacity-70">ወረፍት ይዝለሉ • Skip the queue</p>
            </div>
          </div>

          {/* Link Account Card */}
          <div className="bg-[var(--tg-theme-secondary-bg-color)] rounded-2xl p-5 shadow-lg">
            <div className="mb-5">
              <h2 className="text-lg font-bold mb-1">📱 ስልክ ያገናኙ • Link Phone</h2>
              <p className="text-sm opacity-70">ለመጀመር ስልክ ያገናኙ</p>
            </div>

            {error && (
              <div className="mb-4 p-4 bg-orange-50 border-2 border-orange-200 rounded-xl">
                <div className="mb-3">
                  {error === 'ACCOUNT_NOT_FOUND' ? (
                    <>
                      <p className="font-bold mb-2">⚠️ መለያ የለም</p>
                      <p className="text-sm mb-2">
                        በዚህ ስልክ ቁጥር መለያ አልተገኘም።
                      </p>
                      <p className="text-xs opacity-80 mb-3">
                        አዲስ መለያ ለመክፈት በድረ-ገጽ ይመዝገቡ።
                      </p>
                      <a
                        href="https://teraye.com/fin-auth"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block w-full py-3 bg-blue-600 text-white rounded-lg font-bold text-center"
                      >
                        ይመዝገቡ • Register Now
                      </a>
                    </>
                  ) : error === 'FIN_NOT_VERIFIED' ? (
                    <>
                      <p className="font-bold mb-2">⚠️ FIN ያረጋግጡ</p>
                      <p className="text-sm mb-3">
                        መለያዎ FIN ማረጋገጫ ያስፈልጋል።
                      </p>
                      <a
                        href="https://teraye.com/fin-auth"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block w-full py-3 bg-blue-600 text-white rounded-lg font-bold text-center"
                      >
                        FIN ያረጋግጡ • Verify FIN
                      </a>
                    </>
                  ) : error === 'INVALID_ACCOUNT_TYPE' ? (
                    <>
                      <p className="font-bold mb-2">⚠️ የደንበኛ መለያ ብቻ</p>
                      <p className="text-sm">
                        ይህ የሰራተኛ/አቅራቢ መለያ ነው። ቴሌግራም የደንበኛ መለያ ብቻ ይገናኛል።
                      </p>
                    </>
                  ) : (
                    <p className="text-sm">{error}</p>
                  )}
                </div>
              </div>
            )}

            <div className="mb-5">
              <label className="block text-sm font-medium mb-2">ስልክ • Phone</label>
              <input
                type="tel"
                placeholder="09________"
                value={phone}
                maxLength={10}
                onChange={(e) => {
                  const value = e.target.value.replace(/\D/g, '');
                  setPhone(value);
                }}
                className="w-full p-3 rounded-xl border-2 bg-[var(--tg-theme-bg-color)] text-[var(--tg-theme-text-color)] border-[var(--tg-theme-hint-color)] focus:border-[var(--tg-theme-button-color)] outline-none text-lg"
              />
              <p className="text-xs opacity-60 mt-1">
                (09 ወይም 07 ይጀምር)
              </p>
            </div>

            <button
              onClick={handleLinkAccount}
              disabled={!phone || phone.length !== 10 || loading}
              className="w-full py-3 rounded-xl bg-[var(--tg-theme-button-color)] text-[var(--tg-theme-button-text-color)] font-bold shadow-lg disabled:opacity-50"
            >
              {loading ? '⏳ በመገናኘት...' : 'አገናኝ • Link'}
            </button>
          </div>

          <div className="mt-4 text-center text-xs opacity-60">
            🔒 በቴሌግራም የተጠበቀ
          </div>
        </div>
      </div>
    );
  }

  // Booking form view - Bilingual
  if (view === 'booking' && selectedService) {
    return (
      <div className="min-h-screen bg-[var(--tg-theme-bg-color)] text-[var(--tg-theme-text-color)]">
        <div className="bg-[var(--tg-theme-button-color)] text-[var(--tg-theme-button-text-color)] p-4">
          <button
            onClick={() => {
              setView('services');
              setSelectedService(null);
            }}
            className="mb-2 text-sm"
          >
            ← ተመለስ
          </button>
          <h1 className="text-lg font-bold">{selectedService.name}</h1>
          <p className="text-xs opacity-80">{selectedService.subCity}, W{selectedService.woreda}</p>
        </div>

        <div className="p-5 max-w-2xl mx-auto">
          {error && (
            <div className="mb-4 p-5 bg-gradient-to-br from-orange-50 to-red-50 border-2 border-orange-300/50 rounded-2xl">
              <div className="flex items-start gap-3 mb-3">
                <span className="text-3xl">⚠️</span>
                <div className="flex-1">
                  {error === 'FIN_VERIFICATION_REQUIRED' ? (
                    <>
                      <p className="text-orange-800 font-bold mb-1">FIN ማረጋገጫ ያስፈልጋል • FIN Verification Required</p>
                      <p className="text-orange-700 text-sm leading-relaxed mb-3">
                        ቀጠሮ ለመያዝ የፋይዳ መታወቂያ (FIN) ማረጋገጫ ያስፈልጋል።
                      </p>
                      <p className="text-orange-600 text-xs leading-relaxed">
                        FIN verification is required before you can book appointments.
                      </p>
                    </>
                  ) : (
                    <p className="text-red-500 text-sm font-medium leading-relaxed whitespace-pre-line">{error}</p>
                  )}
                </div>
              </div>

              {error === 'FIN_VERIFICATION_REQUIRED' && (
                <a
                  href="https://teraye.com/fin-auth"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full py-4 px-5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-bold text-center shadow-lg hover:shadow-xl transition-all transform hover:scale-[1.02] active:scale-[0.98]"
                >
                  <div className="flex items-center justify-center gap-2">
                    <span>🔐</span>
                    <span>FIN ያረጋግጡ • Verify FIN</span>
                    <span>→</span>
                  </div>
                  <div className="text-xs mt-2 opacity-90">teraye.com/fin-auth</div>
                </a>
              )}
            </div>
          )}

          <div className="bg-[var(--tg-theme-secondary-bg-color)] rounded-3xl p-6 mb-4 shadow-xl border border-[var(--tg-theme-hint-color)]/20">
            <h2 className="text-lg font-bold mb-5 flex items-center gap-2">
              <span className="text-2xl">📅</span>
              <span>ቀንና ሰዓት ምረጥ • Select Date & Time</span>
            </h2>

            {/* Ethiopian Date Selection */}
            <div className="mb-5">
              <label className="block text-sm font-semibold mb-3">
                📆 ቀን ምረጥ • Select Date (የኢትዮጵያ ዘመን)
              </label>

              {selectedEthiopianDate && (
                <div className="grid grid-cols-3 gap-2">
                  {/* Year Dropdown */}
                  <div>
                    <label className="block text-xs mb-1 opacity-70">ዓመት•Year</label>
                    <select
                      value={selectedEthiopianDate.year}
                      onChange={(e) => {
                        const newYear = parseInt(e.target.value);
                        const newDate = { ...selectedEthiopianDate, year: newYear };
                        handleEthiopianDateChange(newDate);
                      }}
                      className="w-full p-3 rounded-xl bg-[var(--tg-theme-bg-color)] border-2 border-[var(--tg-theme-hint-color)] text-[var(--tg-theme-text-color)] focus:border-[var(--tg-theme-button-color)] outline-none text-sm font-medium"
                    >
                      {[0, 1].map(offset => {
                        const year = getTodayEthiopian().year + offset;
                        return <option key={year} value={year}>{year}</option>;
                      })}
                    </select>
                  </div>

                  {/* Month Dropdown */}
                  <div>
                    <label className="block text-xs mb-1 opacity-70">ወር•Month</label>
                    <select
                      value={selectedEthiopianDate.month}
                      onChange={(e) => {
                        const newMonth = parseInt(e.target.value);
                        let newDay = selectedEthiopianDate.day;
                        const maxDays = getDaysInEthiopianMonth(selectedEthiopianDate.year, newMonth);
                        if (newDay > maxDays) newDay = maxDays;

                        const newDate = { ...selectedEthiopianDate, month: newMonth, day: newDay };
                        handleEthiopianDateChange(newDate);
                      }}
                      className="w-full p-3 rounded-xl bg-[var(--tg-theme-bg-color)] border-2 border-[var(--tg-theme-hint-color)] text-[var(--tg-theme-text-color)] focus:border-[var(--tg-theme-button-color)] outline-none text-sm font-medium"
                    >
                      {Array.from({ length: 13 }, (_, i) => i + 1).map(month => (
                        <option key={month} value={month}>
                          {getEthiopianMonthName(month, 'am')}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Day Dropdown */}
                  <div>
                    <label className="block text-xs mb-1 opacity-70">ቀን•Day</label>
                    <select
                      value={selectedEthiopianDate.day}
                      onChange={(e) => {
                        const newDay = parseInt(e.target.value);
                        const newDate = { ...selectedEthiopianDate, day: newDay };
                        handleEthiopianDateChange(newDate);
                      }}
                      className="w-full p-3 rounded-xl bg-[var(--tg-theme-bg-color)] border-2 border-[var(--tg-theme-hint-color)] text-[var(--tg-theme-text-color)] focus:border-[var(--tg-theme-button-color)] outline-none text-sm font-medium"
                    >
                      {Array.from(
                        { length: getDaysInEthiopianMonth(selectedEthiopianDate.year, selectedEthiopianDate.month) },
                        (_, i) => i + 1
                      ).map(day => (
                        <option key={day} value={day}>{day}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Show Gregorian equivalent */}
              {selectedEthiopianDate && (
                <div className="mt-2 text-xs opacity-60 text-center">
                  {new Date(selectedDate).toLocaleDateString('en-US', {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                  })}
                </div>
              )}
            </div>

            {/* Time Slots - Bilingual */}
            <div className="mb-5">
              <label className="block text-sm font-semibold mb-3">
                🕐 ሰዓት ምረጥ • Select Time Slot
              </label>

              {loadingSlots ? (
                <div className="text-center py-12 bg-[var(--tg-theme-bg-color)] rounded-2xl">
                  <div className="inline-block h-10 w-10 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent mb-3"></div>
                  <p className="text-sm font-medium">በመጫን ላይ... • Loading slots...</p>
                </div>
              ) : availableSlots.length === 0 ? (
                <div className="text-center py-12 bg-[var(--tg-theme-bg-color)] rounded-2xl border-2 border-dashed border-[var(--tg-theme-hint-color)]/30">
                  <div className="text-5xl mb-3">📅</div>
                  <p className="font-semibold mb-1">ባለው ቀን ክፍት የሆነ ሰዓት የለም</p>
                  <p className="opacity-70 text-sm mb-1">No available slots for this date</p>
                  <p className="text-xs opacity-50">ሌላ ቀን ይምረጡ • Please select another date</p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2 max-h-72 overflow-y-auto p-1">
                  {availableSlots.map((slot) => (
                    <button
                      key={slot.time}
                      onClick={() => setSelectedTime(slot.time)}
                      disabled={!slot.available}
                      className={`p-3 rounded-xl text-sm font-bold transition-all transform ${
                        selectedTime === slot.time
                          ? 'bg-gradient-to-br from-green-500 to-emerald-600 text-white shadow-xl scale-110 ring-2 ring-green-400'
                          : slot.available
                          ? 'bg-[var(--tg-theme-bg-color)] hover:bg-[var(--tg-theme-button-color)]/20 border-2 border-[var(--tg-theme-hint-color)] hover:scale-105'
                          : 'bg-[var(--tg-theme-bg-color)] opacity-30 cursor-not-allowed border border-[var(--tg-theme-hint-color)]/20'
                      }`}
                    >
                      <div>{slot.time}</div>
                      {!slot.available && (
                        <div className="text-xs mt-1 font-normal">ተሞልቷል•Full</div>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {selectedTime && selectedEthiopianDate && (
                <div className="mt-4 p-4 bg-green-500/10 border-2 border-green-500/30 rounded-2xl">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">✓</span>
                    <div className="flex-1">
                      <p className="text-green-700 font-bold text-sm mb-1">የተመረጠ ሰዓት • Selected Time</p>
                      <p className="text-green-600 font-semibold">
                        {getEthiopianMonthName(selectedEthiopianDate.month, 'am')} {selectedEthiopianDate.day}, {selectedEthiopianDate.year}
                        {' @ '}{selectedTime}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Payment Summary - Bilingual */}
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="p-4 bg-[var(--tg-theme-bg-color)] rounded-2xl border border-[var(--tg-theme-hint-color)]/30">
                <div className="text-xs opacity-70 mb-1">የማስያዣ ክፍያ • Booking Fee</div>
                <div className="text-xl font-bold flex items-baseline gap-1">
                  <span>{selectedService.bookingFee}</span>
                  <span className="text-sm">ብር•Br</span>
                </div>
              </div>
              {user?.walletDebt && user.walletDebt > 0 && (
                <div className="p-4 bg-red-50 rounded-2xl border-2 border-red-200">
                  <div className="text-xs opacity-70 mb-1">የተበደረ • Your Debt</div>
                  <div className="text-xl font-bold text-red-600 flex items-baseline gap-1">
                    <span>+{user.walletDebt}</span>
                    <span className="text-sm">ብር•Br</span>
                  </div>
                </div>
              )}
            </div>

            {user?.walletDebt && user.walletDebt > 0 && (
              <div className="mb-4 p-4 bg-yellow-500/10 border-2 border-yellow-500/30 rounded-2xl">
                <div className="flex items-start gap-3">
                  <span className="text-2xl">💡</span>
                  <div className="flex-1">
                    <p className="text-yellow-700 font-semibold text-sm">
                      ጠቅላላ ክፍያ • Total Payment
                    </p>
                    <p className="text-yellow-600 font-bold text-lg">
                      {selectedService.bookingFee + user.walletDebt} ብር • Birr
                    </p>
                    <p className="text-xs opacity-70 mt-1">(የተበደረን ጨምሮ • including debt)</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            onClick={handleBookNow}
            disabled={!selectedDate || !selectedTime || bookingLoading}
            className="w-full py-5 rounded-2xl bg-gradient-to-r from-green-500 to-emerald-600 text-white font-bold text-lg shadow-2xl disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-[1.02] active:scale-[0.98] transition-all"
          >
            {bookingLoading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="animate-spin">⏳</span>
                <span>በመጫን ላይ... • Loading...</span>
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                <span>💰</span>
                <span>ይክፈሉና ይያዙ • Pay & Book Now</span>
              </span>
            )}
          </button>

          <div className="mt-4 text-center space-y-2">
            <p className="text-xs opacity-60 flex items-center justify-center gap-2">
              <span>📱</span>
              <span>በሞባይል ገንዘብ ይክፈሉ • Pay with mobile money</span>
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Appointments view - Bilingual
  if (view === 'appointments') {
    return (
      <div className="min-h-screen bg-[var(--tg-theme-bg-color)] text-[var(--tg-theme-text-color)]">
        <div className="bg-gradient-to-br from-[var(--tg-theme-button-color)] to-blue-600 text-[var(--tg-theme-button-text-color)] p-5 shadow-2xl">
          <button
            onClick={() => setView('services')}
            className="mb-3 text-sm font-semibold flex items-center gap-2 hover:opacity-80 transition-opacity"
          >
            <span>←</span>
            <span>ተመለስ • Back</span>
          </button>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <span>📅</span>
            <span>የእኔ ቀጠሮዎች • My Appointments</span>
          </h1>
        </div>

        <div className="p-5 max-w-2xl mx-auto">
          {appointments.length === 0 ? (
            <div className="text-center py-16 bg-[var(--tg-theme-secondary-bg-color)] rounded-3xl shadow-xl border border-[var(--tg-theme-hint-color)]/20">
              <div className="text-6xl mb-4">📅</div>
              <p className="text-lg font-semibold mb-1">ምንም ቀጠሮ የለም</p>
              <p className="opacity-70 mb-6">No upcoming appointments</p>
              <button
                onClick={() => setView('services')}
                className="px-8 py-4 bg-gradient-to-r from-[var(--tg-theme-button-color)] to-blue-600 text-[var(--tg-theme-button-text-color)] rounded-2xl font-bold shadow-xl hover:shadow-2xl transition-all transform hover:scale-105"
              >
                አሁኑኑ ይዘ • Book Now
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {appointments.map((apt) => (
                <div
                  key={apt._id}
                  className="bg-[var(--tg-theme-secondary-bg-color)] rounded-2xl p-5 shadow-xl hover:shadow-2xl transition-all border border-[var(--tg-theme-hint-color)]/10"
                >
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="font-bold text-lg flex-1 leading-tight">{apt.serviceId.name}</h3>
                    <span className="bg-gradient-to-r from-green-500 to-emerald-600 text-white px-4 py-2 rounded-full text-sm font-bold shadow-lg ml-2">
                      ተራ•#{String(apt.queueNumber).padStart(3, '0')}
                    </span>
                  </div>

                  <div className="space-y-2 mb-3">
                    <p className="text-sm flex items-center gap-2 opacity-90">
                      <span>📍</span>
                      <span className="font-medium">{apt.serviceId.subCity}, ወረዳ•Woreda {apt.serviceId.woreda}</span>
                    </p>
                    <p className="text-sm flex items-center gap-2 opacity-90">
                      <span>📅</span>
                      <span className="font-medium">
                        {(() => {
                          const date = new Date(apt.appointmentDate);
                          const ethDate = gregorianToEthiopian(date);
                          const monthName = getEthiopianMonthName(ethDate.month, 'am');
                          const time = date.toLocaleTimeString('en-US', {
                            timeZone: 'Africa/Addis_Ababa',
                            hour: 'numeric',
                            minute: '2-digit'
                          });
                          return `${monthName} ${ethDate.day}, ${ethDate.year} • ${time}`;
                        })()}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`text-xs px-3 py-2 rounded-full font-bold ${
                      apt.status === 'WAITING' ? 'bg-yellow-500/20 text-yellow-700' :
                      apt.status === 'SERVING' ? 'bg-green-500/20 text-green-700' :
                      apt.status === 'COMPLETED' ? 'bg-blue-500/20 text-blue-700' :
                      'bg-gray-500/20 text-gray-700'
                    }`}>
                      {apt.status === 'WAITING' ? '⏳ በመጠባበቅ ላይ • Waiting' :
                       apt.status === 'SERVING' ? '🔔 በአገልግሎት ላይ • Serving' :
                       apt.status === 'COMPLETED' ? '✅ ተጠናቋል • Completed' :
                       apt.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Services list view (main)
  // Note: TypeScript narrows the view type here since booking and appointments
  // were already handled above, so we assert the full type for UI comparisons
  const currentView = view as 'services' | 'booking' | 'appointments';

  return (
    <div className="min-h-screen bg-[var(--tg-theme-bg-color)] text-[var(--tg-theme-text-color)]">
      {/* Header */}
      <div className="bg-[var(--tg-theme-button-color)] text-[var(--tg-theme-button-text-color)] p-4 shadow-lg">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-lg font-bold">{user?.firstName}</h1>
              <p className="text-xs opacity-80">{user?.phone}</p>
            </div>
            {user?.walletDebt !== undefined && user.walletDebt > 0 && (
              <div className="text-sm bg-red-500/20 px-3 py-1 rounded-lg">
                {user.walletDebt} ብር
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-4">
        {/* Navigation */}
        <div className="flex gap-2 mb-4 p-1 bg-[var(--tg-theme-secondary-bg-color)] rounded-xl">
          <button
            onClick={() => setView('services')}
            className={`flex-1 py-2 rounded-lg font-medium text-sm ${
              currentView === 'services'
                ? 'bg-[var(--tg-theme-button-color)] text-[var(--tg-theme-button-text-color)]'
                : ''
            }`}
          >
            🏢 አገልግሎት
          </button>
          <button
            onClick={() => setView('appointments')}
            className={`flex-1 py-2 rounded-lg font-medium text-sm relative ${
              currentView === 'appointments'
                ? 'bg-[var(--tg-theme-button-color)] text-[var(--tg-theme-button-text-color)]'
                : ''
            }`}
          >
            📅 ቀጠሮዎች
            {appointments.length > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">
                {appointments.length}
              </span>
            )}
          </button>
        </div>

        {/* Filters */}
        <div className="mb-4 bg-[var(--tg-theme-secondary-bg-color)] rounded-xl p-4">
          <h2 className="text-sm font-bold mb-3">🔍 አጣራ • Filter</h2>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium mb-1">ክልል</label>
                <select
                  value={selectedSubCity}
                  onChange={(e) => setSelectedSubCity(e.target.value)}
                  className="w-full p-2 rounded-lg bg-[var(--tg-theme-bg-color)] border border-[var(--tg-theme-hint-color)] text-sm"
                >
                  <option value="">ሁሉም • All</option>
                  <option value="Addis Ketema">አዲስ ከተማ • Addis Ketema</option>
                  <option value="Akaky Kaliti">አቃቂ ቃሊቲ • Akaky Kaliti</option>
                  <option value="Arada">አራዳ • Arada</option>
                  <option value="Bole">ቦሌ • Bole</option>
                  <option value="Gullele">ጉለሌ • Gullele</option>
                  <option value="Kirkos">ቂርቆስ • Kirkos</option>
                  <option value="Kolfe Keranio">ኮልፌ ቀራኒዮ • Kolfe Keranio</option>
                  <option value="Lideta">ልደታ • Lideta</option>
                  <option value="Nifas Silk-Lafto">ንፋስ ስልክ ላፍቶ • Nifas Silk-Lafto</option>
                  <option value="Yeka">የካ • Yeka</option>
                  <option value="Lemi Kura">ለሚ ኩራ • Lemi Kura</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">ወረዳ</label>
                <select
                  value={selectedWoreda}
                  onChange={(e) => setSelectedWoreda(e.target.value)}
                  className="w-full p-2 rounded-lg bg-[var(--tg-theme-bg-color)] border border-[var(--tg-theme-hint-color)] text-sm"
                >
                  <option value="">ሁሉም • All</option>
                  <option value="01">01</option>
                  <option value="02">02</option>
                  <option value="03">03</option>
                  <option value="04">04</option>
                  <option value="05">05</option>
                  <option value="06">06</option>
                  <option value="07">07</option>
                  <option value="08">08</option>
                  <option value="09">09</option>
                  <option value="10">10</option>
                  <option value="11">11</option>
                  <option value="12">12</option>
                  <option value="13">13</option>
                  <option value="14">14</option>
                  <option value="15">15</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">ምድብ</label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full p-2 rounded-lg bg-[var(--tg-theme-bg-color)] border border-[var(--tg-theme-hint-color)] text-sm"
              >
                <option value="">ሁሉም • All Categories</option>
                <option value="PASSPORT_IMMIGRATION">🛂 ፓስፖርትና ስደት • Passport & Immigration</option>
                <option value="TRANSPORT_VEHICLES">🚗 መጓጓዣና ተሽከርካሪዎች • Transport & Vehicles</option>
                <option value="CIVIL_REGISTRATION">📋 የሲቪል ምዝገባ • Civil Registration</option>
                <option value="TAX_REVENUE">💰 ግብርና ገቢ • Tax & Revenue</option>
                <option value="MAJOR_HOSPITALS">🏥 ትላልቅ ሆስፒታሎች • Major Hospitals</option>
                <option value="BUSINESS_TRADE">💼 ንግድና ንግድ • Business & Trade</option>
                <option value="BANKING_FINANCE">🏦 ባንክና ፋይናንስ • Banking & Finance</option>
                <option value="EMBASSY_CONSULAR">🏛️ ኤምባሲና ቆንስላ • Embassy & Consular</option>
                <option value="LEGAL_NOTARY">⚖️ ህጋዊና ኖታሪ • Legal & Notary</option>
                <option value="LAND_PROPERTY">🏘️ መሬትና ንብረት • Land & Property</option>
                <option value="OTHER">📦 ሌላ • Other</option>
              </select>
            </div>
          </div>
        </div>

        {/* Services List */}
        <div>
          <h2 className="text-base font-bold mb-3">አገልግሎቶች • Services</h2>

          {services.length === 0 ? (
            <div className="text-center py-12 bg-[var(--tg-theme-secondary-bg-color)] rounded-xl">
              <div className="text-4xl mb-2">🔍</div>
              <p className="text-sm opacity-70">የለም</p>
            </div>
          ) : (
            <div className="space-y-3">
              {services.map((service) => (
                <div
                  key={service._id}
                  className="bg-[var(--tg-theme-secondary-bg-color)] rounded-xl p-4"
                >
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-bold flex-1">{service.name}</h3>
                    <span className="bg-green-600 text-white px-3 py-1 rounded-full text-sm font-bold ml-2">
                      {service.bookingFee} ብር
                    </span>
                  </div>

                  <div className="text-sm mb-3 opacity-80">
                    📍 {service.subCity}, W{service.woreda}
                  </div>

                  <button
                    onClick={() => handleSelectService(service)}
                    className="w-full py-2 bg-[var(--tg-theme-button-color)] text-[var(--tg-theme-button-text-color)] rounded-lg font-bold"
                  >
                    ይዘ • Book
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-6 mb-4 text-center text-xs opacity-50">
          Tera Queue
        </div>
      </div>
    </div>
  );
}