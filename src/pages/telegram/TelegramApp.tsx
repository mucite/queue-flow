import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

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
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedDate, setSelectedDate] = useState('');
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
      const response = await fetch(`${import.meta.env.VITE_API_URL}/telegram/user-info`, {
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
        loadServices();
        loadAppointments(initData);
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

    if (!phone.startsWith('+251') || phone.length < 13) {
      setError('Please enter a valid Ethiopian phone number (+251...)');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const response = await fetch(`${import.meta.env.VITE_API_URL}/telegram/link-account`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          initData: tg.initData,
          phone: phone
        })
      });

      const data = await response.json();

      if (response.ok) {
        setIsLinked(true);
        setUser(data.user);
        tg.showAlert('✅ Account linked successfully!');
        loadServices();
        loadAppointments(tg.initData);
      } else {
        // Handle specific error cases
        if (data.message === 'ACCOUNT_NOT_FOUND' || data.requiresWebRegistration) {
          setError('No account found with this phone number.\n\n📝 Please register on the web first with your Fayda ID (FIN).\n\nVisit: ' + (data.registrationUrl || 'https://tera.et'));
          tg.showAlert('⚠️ Account not found!\n\nPlease register on the web first with your Fayda ID.');
        } else if (data.message === 'FIN_NOT_VERIFIED' || data.requiresFIN) {
          setError('Your account needs FIN verification.\n\n🔐 Please complete registration on the web.\n\nVisit: ' + (data.verificationUrl || 'https://tera.et/fin-verify'));
          tg.showAlert('⚠️ FIN verification required!\n\nPlease verify your Fayda ID on the web first.');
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

      const response = await fetch(`${import.meta.env.VITE_API_URL}/telegram/services?${params}`);

      if (!response.ok) {
        throw new Error('Failed to load services');
      }

      const data = await response.json();
      setServices(data.services || []);
    } catch (error: any) {
      console.error('Load services error:', error);
      tg?.showAlert('Failed to load services');
    }
  };

  const loadAppointments = async (initData: string) => {
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL}/telegram/my-appointments`, {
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
  }, [selectedSubCity, selectedWoreda, isLinked]);

  const handleSelectService = (service: Service) => {
    setSelectedService(service);
    setView('booking');

    // Set default date to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    setSelectedDate(tomorrow.toISOString().slice(0, 10));
    setSelectedTime('');

    // Load available slots for tomorrow
    loadAvailableSlots(service._id, tomorrow.toISOString().slice(0, 10));
  };

  const loadAvailableSlots = async (serviceId: string, date: string) => {
    try {
      setLoadingSlots(true);
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/telegram/available-slots?serviceId=${serviceId}&date=${date}`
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

  const handleDateChange = (date: string) => {
    setSelectedDate(date);
    setSelectedTime('');
    if (selectedService) {
      loadAvailableSlots(selectedService._id, date);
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

      const response = await fetch(`${import.meta.env.VITE_API_URL}/telegram/initialize-booking`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          initData: tg.initData,
          serviceId: selectedService._id,
          appointmentDate: appointmentDateTime.toISOString()
        })
      });

      const data = await response.json();

      if (response.ok) {
        // Payment invoice sent via Telegram natively
        // User will see the invoice in their Telegram chat
        tg.showAlert(`✅ ${data.message}\n\nPlease check your Telegram messages to complete payment.`);

        // Go back to services list
        setView('services');
        setSelectedService(null);

        // Reload appointments after a delay to show new booking once paid
        setTimeout(() => {
          loadAppointments(tg.initData);
        }, 3000);
      } else {
        // Handle FIN verification requirement
        if (data.message === 'FIN_VERIFICATION_REQUIRED' || data.requiresFIN) {
          setError('⚠️ FIN Verification Required\n\nYour account needs Fayda ID (FIN) verification before you can book appointments.\n\nPlease visit the web app to complete verification:\n' + (data.verificationUrl || 'https://tera.et/fin-verify'));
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
    // Link phone screen
    return (
      <div className="min-h-screen p-6 bg-[var(--tg-theme-bg-color)] text-[var(--tg-theme-text-color)]">
        <div className="max-w-md mx-auto">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold mb-2">🎯 ተራ</h1>
            <p className="text-xl font-semibold mb-1">Tera Queue</p>
            <p className="text-sm opacity-70">Skip the line! Book your spot.</p>
          </div>

          <div className="bg-[var(--tg-theme-secondary-bg-color)] rounded-2xl p-6 shadow-lg">
            <h2 className="text-xl font-semibold mb-2">Link Your Phone</h2>
            <p className="text-sm opacity-80 mb-6">
              Connect your phone number to start booking appointments and receive notifications.
            </p>

            {error && (
              <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-500 text-sm">
                {error}
              </div>
            )}

            <div className="mb-6">
              <label className="block text-sm font-medium mb-2">Phone Number</label>
              <input
                type="tel"
                placeholder="+251912345678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full p-4 rounded-xl border-2 bg-[var(--tg-theme-bg-color)] text-[var(--tg-theme-text-color)] border-[var(--tg-theme-hint-color)] focus:border-[var(--tg-theme-button-color)] outline-none transition-colors"
              />
              <p className="text-xs opacity-60 mt-2">Ethiopian format: +251XXXXXXXXX</p>
            </div>

            <button
              onClick={handleLinkAccount}
              disabled={!phone || loading}
              className="w-full py-4 rounded-xl bg-[var(--tg-theme-button-color)] text-[var(--tg-theme-button-text-color)] font-semibold text-lg shadow-lg hover:shadow-xl transition-shadow disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Linking...' : 'Link Account'}
            </button>
          </div>

          <div className="mt-6 text-center text-xs opacity-60">
            <p>🔒 Secured by Telegram</p>
            <p>Your data is encrypted and protected</p>
          </div>
        </div>
      </div>
    );
  }

  // Booking form view
  if (view === 'booking' && selectedService) {
    return (
      <div className="min-h-screen bg-[var(--tg-theme-bg-color)] text-[var(--tg-theme-text-color)]">
        <div className="bg-[var(--tg-theme-button-color)] text-[var(--tg-theme-button-text-color)] p-4 shadow-lg">
          <button
            onClick={() => {
              setView('services');
              setSelectedService(null);
            }}
            className="mb-2 text-sm opacity-90"
          >
            ← Back to Services
          </button>
          <h1 className="text-xl font-bold">{selectedService.name}</h1>
          <p className="text-sm opacity-90">{selectedService.subCity}, Woreda {selectedService.woreda}</p>
        </div>

        <div className="p-6 max-w-2xl mx-auto">
          {error && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-500 text-sm">
              {error}
            </div>
          )}

          <div className="bg-[var(--tg-theme-secondary-bg-color)] rounded-2xl p-6 mb-4">
            <h2 className="text-lg font-semibold mb-4">📅 Select Date & Time</h2>

            {/* Date Selection */}
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2">Select Date</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => handleDateChange(e.target.value)}
                min={new Date().toISOString().slice(0, 10)}
                className="w-full p-3 rounded-xl bg-[var(--tg-theme-bg-color)] border-2 border-[var(--tg-theme-hint-color)] text-[var(--tg-theme-text-color)] focus:border-[var(--tg-theme-button-color)] outline-none"
              />
            </div>

            {/* Time Slots */}
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2">Select Time Slot</label>

              {loadingSlots ? (
                <div className="text-center py-8">
                  <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent"></div>
                  <p className="mt-2 text-sm opacity-70">Loading available slots...</p>
                </div>
              ) : availableSlots.length === 0 ? (
                <div className="text-center py-8 bg-[var(--tg-theme-bg-color)] rounded-xl">
                  <div className="text-3xl mb-2">📅</div>
                  <p className="opacity-70">No available slots for this date</p>
                  <p className="text-xs opacity-50 mt-1">Please select another date</p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2 max-h-64 overflow-y-auto">
                  {availableSlots.map((slot) => (
                    <button
                      key={slot.time}
                      onClick={() => setSelectedTime(slot.time)}
                      disabled={!slot.available}
                      className={`p-3 rounded-lg text-sm font-medium transition-colors ${
                        selectedTime === slot.time
                          ? 'bg-[var(--tg-theme-button-color)] text-[var(--tg-theme-button-text-color)] ring-2 ring-offset-2 ring-[var(--tg-theme-button-color)]'
                          : slot.available
                          ? 'bg-[var(--tg-theme-bg-color)] hover:bg-[var(--tg-theme-button-color)]/20 border border-[var(--tg-theme-hint-color)]'
                          : 'bg-[var(--tg-theme-bg-color)] opacity-40 cursor-not-allowed'
                      }`}
                    >
                      {slot.time}
                      {!slot.available && (
                        <div className="text-xs mt-1">Full</div>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {selectedTime && (
                <div className="mt-3 p-3 bg-green-500/10 border border-green-500/30 rounded-lg text-green-600 text-sm">
                  ✓ Selected: {new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} at {selectedTime}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4 mt-4 text-sm">
              <div className="p-3 bg-[var(--tg-theme-bg-color)] rounded-lg">
                <div className="opacity-70">Booking Fee</div>
                <div className="text-lg font-bold">{selectedService.bookingFee} Br</div>
              </div>
              {user?.walletDebt && user.walletDebt > 0 && (
                <div className="p-3 bg-[var(--tg-theme-bg-color)] rounded-lg">
                  <div className="opacity-70">Your Debt</div>
                  <div className="text-lg font-bold text-red-500">+{user.walletDebt} Br</div>
                </div>
              )}
            </div>

            {user?.walletDebt && user.walletDebt > 0 && (
              <div className="mt-4 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg text-yellow-600 text-sm">
                💡 Your total payment will be {selectedService.bookingFee + user.walletDebt} Br (including debt)
              </div>
            )}
          </div>

          <button
            onClick={handleBookNow}
            disabled={!selectedDate || !selectedTime || bookingLoading}
            className="w-full py-4 rounded-xl bg-[var(--tg-theme-button-color)] text-[var(--tg-theme-button-text-color)] font-bold text-lg shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {bookingLoading ? 'Sending Invoice...' : '💳 Send Payment Invoice'}
          </button>

          <p className="text-xs text-center mt-4 opacity-60">
            📨 Payment invoice will be sent to your Telegram chat
          </p>
        </div>
      </div>
    );
  }

  // Appointments view
  if (view === 'appointments') {
    return (
      <div className="min-h-screen bg-[var(--tg-theme-bg-color)] text-[var(--tg-theme-text-color)]">
        <div className="bg-[var(--tg-theme-button-color)] text-[var(--tg-theme-button-text-color)] p-4 shadow-lg">
          <button
            onClick={() => setView('services')}
            className="mb-2 text-sm opacity-90"
          >
            ← Back
          </button>
          <h1 className="text-xl font-bold">My Appointments</h1>
        </div>

        <div className="p-6 max-w-2xl mx-auto">
          {appointments.length === 0 ? (
            <div className="text-center py-12 bg-[var(--tg-theme-secondary-bg-color)] rounded-2xl">
              <div className="text-4xl mb-3">📅</div>
              <p className="opacity-70">No upcoming appointments</p>
              <button
                onClick={() => setView('services')}
                className="mt-4 px-6 py-2 bg-[var(--tg-theme-button-color)] text-[var(--tg-theme-button-text-color)] rounded-lg"
              >
                Book Now
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {appointments.map((apt) => (
                <div
                  key={apt._id}
                  className="bg-[var(--tg-theme-secondary-bg-color)] rounded-xl p-4 shadow"
                >
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-semibold">{apt.serviceId.name}</h3>
                    <span className="bg-green-500 text-white px-3 py-1 rounded-full text-xs font-bold">
                      #{String(apt.queueNumber).padStart(3, '0')}
                    </span>
                  </div>
                  <p className="text-sm opacity-80">
                    📍 {apt.serviceId.subCity}, Woreda {apt.serviceId.woreda}
                  </p>
                  <p className="text-sm opacity-80">
                    📅 {new Date(apt.appointmentDate).toLocaleString('en-US', {
                      timeZone: 'Africa/Addis_Ababa',
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit'
                    })}
                  </p>
                  <div className="mt-2">
                    <span className="text-xs px-2 py-1 bg-blue-500/20 text-blue-500 rounded">
                      {apt.status}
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
      <div className="bg-[var(--tg-theme-button-color)] text-[var(--tg-theme-button-text-color)] p-6 shadow-lg">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-2xl font-bold mb-1">Welcome, {user?.firstName}! 👋</h1>
          <p className="text-sm opacity-90">{user?.phone}</p>
          {user?.walletDebt !== undefined && user.walletDebt > 0 && (
            <div className="mt-2 text-sm bg-white/20 inline-block px-3 py-1 rounded-full">
              💰 Debt: {user.walletDebt} Br
            </div>
          )}
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-6">
        {/* Navigation */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setView('services')}
            className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors ${
              currentView === 'services'
                ? 'bg-[var(--tg-theme-button-color)] text-[var(--tg-theme-button-text-color)]'
                : 'bg-[var(--tg-theme-secondary-bg-color)]'
            }`}
          >
            📋 Services
          </button>
          <button
            onClick={() => setView('appointments')}
            className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors ${
              currentView === 'appointments'
                ? 'bg-[var(--tg-theme-button-color)] text-[var(--tg-theme-button-text-color)]'
                : 'bg-[var(--tg-theme-secondary-bg-color)]'
            }`}
          >
            📅 My Bookings {appointments.length > 0 && `(${appointments.length})`}
          </button>
        </div>

        {/* Filters */}
        <div className="mb-6 bg-[var(--tg-theme-secondary-bg-color)] rounded-2xl p-4 shadow">
          <h2 className="text-lg font-semibold mb-3">📍 Filter Services</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1 opacity-70">Sub City</label>
              <input
                type="text"
                placeholder="e.g., Bole"
                value={selectedSubCity}
                onChange={(e) => setSelectedSubCity(e.target.value)}
                className="w-full p-2 rounded-lg bg-[var(--tg-theme-bg-color)] border border-[var(--tg-theme-hint-color)] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1 opacity-70">Woreda</label>
              <input
                type="text"
                placeholder="e.g., 10"
                value={selectedWoreda}
                onChange={(e) => setSelectedWoreda(e.target.value)}
                className="w-full p-2 rounded-lg bg-[var(--tg-theme-bg-color)] border border-[var(--tg-theme-hint-color)] text-sm"
              />
            </div>
          </div>
        </div>

        {/* Services List */}
        <div>
          <h2 className="text-xl font-bold mb-4">📋 Available Services</h2>

          {services.length === 0 ? (
            <div className="text-center py-12 bg-[var(--tg-theme-secondary-bg-color)] rounded-2xl">
              <div className="text-4xl mb-3">🔍</div>
              <p className="opacity-70">No services found</p>
              <p className="text-sm opacity-50 mt-1">Try adjusting your filters</p>
            </div>
          ) : (
            <div className="space-y-3">
              {services.map((service) => (
                <div
                  key={service._id}
                  className="bg-[var(--tg-theme-secondary-bg-color)] rounded-xl p-4 shadow hover:shadow-lg transition-shadow"
                >
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-semibold text-lg">{service.name}</h3>
                    <span className="bg-[var(--tg-theme-button-color)] text-[var(--tg-theme-button-text-color)] px-3 py-1 rounded-full text-sm font-bold">
                      {service.bookingFee} Br
                    </span>
                  </div>

                  <div className="space-y-1 text-sm opacity-80 mb-3">
                    <p>📍 {service.subCity}, Woreda {service.woreda}</p>
                    {service.category && <p>🏷️ {service.category}</p>}
                    {service.address && <p className="text-xs opacity-60">📧 {service.address}</p>}
                  </div>

                  <button
                    onClick={() => handleSelectService(service)}
                    className="w-full py-2 bg-[var(--tg-theme-button-color)] text-[var(--tg-theme-button-text-color)] rounded-lg font-medium hover:shadow-md transition-shadow"
                  >
                    Book Now →
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="mt-8 text-center text-xs opacity-50">
          <p>Powered by Tera Queue Management System</p>
          <p className="mt-1">🤖 Telegram Mini App</p>
        </div>
      </div>
    </div>
  );
}