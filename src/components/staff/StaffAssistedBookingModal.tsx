import { useState, useEffect } from 'react';
import axiosInstance from '../../api/axios';
import Modal from '../ui/Modal';

interface Service {
    _id: string;
    name: string;
    providerName: string;
    subCity: string;
    woreda: string;
    startTime?: string;
    endTime?: string;
}

interface StaffAssistedBookingModalProps {
    open: boolean;
    onClose: () => void;
    onSuccess: () => void;
    assignedServiceIds?: string[];
}

export default function StaffAssistedBookingModal({
    open,
    onClose,
    onSuccess,
    assignedServiceIds = []
}: StaffAssistedBookingModalProps) {
    const [loading, setLoading] = useState(false);
    const [services, setServices] = useState<Service[]>([]);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const [formData, setFormData] = useState({
        citizenPhone: '',
        citizenFirstName: '',
        citizenFatherName: '',
        serviceId: '',
        appointmentDate: '',
        appointmentTime: '',
        notes: ''
    });

    // Fetch services on mount
    useEffect(() => {
        const fetchServices = async () => {
            try {
                const res = await axiosInstance.get('/services');
                const allServices = res.data?.items || res.data || [];

                // Filter to assigned services if staff has specific assignments
                const filteredServices = assignedServiceIds.length > 0
                    ? allServices.filter((s: Service) => assignedServiceIds.includes(s._id))
                    : allServices;

                setServices(filteredServices);

                // Auto-select first service if only one
                if (filteredServices.length === 1) {
                    setFormData(prev => ({ ...prev, serviceId: filteredServices[0]._id }));
                }
            } catch (err) {
                console.error('Failed to fetch services:', err);
                setError('Failed to load services');
            }
        };

        if (open) {
            fetchServices();
        }
    }, [open, assignedServiceIds]);

    // Reset form when modal closes
    useEffect(() => {
        if (!open) {
            setFormData({
                citizenPhone: '',
                citizenFirstName: '',
                citizenFatherName: '',
                serviceId: services.length === 1 ? services[0]._id : '',
                appointmentDate: '',
                appointmentTime: '',
                notes: ''
            });
            setError('');
            setSuccess('');
        }
    }, [open, services]);

    // Get today's date for min date validation
    const today = new Date().toISOString().split('T')[0];

    // Get selected service details
    const selectedService = services.find(s => s._id === formData.serviceId);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setLoading(true);

        try {
            const response = await axiosInstance.post('/appointments/staff-assisted', {
                citizenPhone: formData.citizenPhone,
                citizenFirstName: formData.citizenFirstName || undefined,
                citizenFatherName: formData.citizenFatherName || undefined,
                serviceId: formData.serviceId,
                appointmentDate: formData.appointmentDate,
                appointmentTime: formData.appointmentTime,
                notes: formData.notes || undefined
            });

            if (response.data.success) {
                const appointment = response.data.appointment;
                setSuccess(
                    `✅ Appointment booked!\n` +
                    `Reference: ${appointment.bookingReference}\n` +
                    `Citizen: ${appointment.citizen.name}\n` +
                    `Date: ${appointment.appointmentDate}\n` +
                    `Time: ${appointment.appointmentTime}\n` +
                    `SMS sent to: ${appointment.citizen.phone}`
                );

                // Call onSuccess after 2 seconds to refresh parent list
                setTimeout(() => {
                    onSuccess();
                    onClose();
                }, 2000);
            }
        } catch (err: any) {
            const errorMessage = err.response?.data?.error || err.message || 'Failed to book appointment';
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const handleInputChange = (field: string, value: string) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    return (
        <Modal
            open={open}
            title="📝 Book for Citizen (FREE)"
            description="For citizens without smartphones or internet access - No payment required"
            onClose={onClose}
            hideActions
        >
            <div className="mb-4 bg-green-50 border border-green-300 rounded-lg p-3">
                <strong className="text-green-800">✅ Walk-In Booking: FREE</strong>
                <p className="text-sm text-green-700 mt-1">
                    No payment required for in-person assistance.
                    <br/>
                    Help citizen book their appointment at no cost.
                </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
                {/* Phone Number */}
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                        Phone Number <span className="text-red-500">*</span>
                    </label>
                    <input
                        type="tel"
                        value={formData.citizenPhone}
                        onChange={(e) => handleInputChange('citizenPhone', e.target.value)}
                        placeholder="0911234567"
                        required
                        className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                    />
                </div>

                {/* Name Fields */}
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                            First Name
                        </label>
                        <input
                            type="text"
                            value={formData.citizenFirstName}
                            onChange={(e) => handleInputChange('citizenFirstName', e.target.value)}
                            placeholder="Abebe"
                            className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                            Father Name
                        </label>
                        <input
                            type="text"
                            value={formData.citizenFatherName}
                            onChange={(e) => handleInputChange('citizenFatherName', e.target.value)}
                            placeholder="Kebede"
                            className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                        />
                    </div>
                </div>

                {/* Service Selection */}
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                        Service <span className="text-red-500">*</span>
                    </label>
                    <select
                        value={formData.serviceId}
                        onChange={(e) => handleInputChange('serviceId', e.target.value)}
                        required
                        className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                    >
                        <option value="">Select service...</option>
                        {services.map(service => (
                            <option key={service._id} value={service._id}>
                                {service.name}
                            </option>
                        ))}
                    </select>
                    {selectedService && (
                        <div className="mt-1 text-xs text-gray-500">
                            {selectedService.woreda || selectedService.subCity} •
                            {selectedService.startTime && selectedService.endTime &&
                                ` Hours: ${selectedService.startTime} - ${selectedService.endTime}`
                            }
                        </div>
                    )}
                </div>

                {/* Date & Time */}
                <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                            Date <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="date"
                            value={formData.appointmentDate}
                            onChange={(e) => handleInputChange('appointmentDate', e.target.value)}
                            min={today}
                            required
                            className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-1">
                            Time <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="time"
                            value={formData.appointmentTime}
                            onChange={(e) => handleInputChange('appointmentTime', e.target.value)}
                            required
                            className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                        />
                    </div>
                </div>

                {/* Notes */}
                <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-1">
                        Notes (optional)
                    </label>
                    <textarea
                        value={formData.notes}
                        onChange={(e) => handleInputChange('notes', e.target.value)}
                        placeholder="Walk-in citizen, assisted by staff..."
                        rows={2}
                        className="w-full border-2 border-gray-300 rounded-lg px-3 py-2 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                    />
                </div>

                {/* Error Message */}
                {error && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-3">
                        <p className="text-sm text-red-700">❌ {error}</p>
                    </div>
                )}

                {/* Success Message */}
                {success && (
                    <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                        <pre className="text-sm text-green-700 whitespace-pre-wrap font-sans">{success}</pre>
                    </div>
                )}

                {/* Action Buttons */}
                <div className="flex items-center justify-end gap-3 pt-2">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={loading}
                        className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={loading || !formData.citizenPhone || !formData.serviceId || !formData.appointmentDate || !formData.appointmentTime}
                        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {loading ? '⏳ Booking...' : '✅ Book Appointment'}
                    </button>
                </div>

                {/* Info Box */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs text-blue-700">
                    <strong>ℹ️ What happens next:</strong>
                    <ul className="mt-1 ml-4 list-disc space-y-1">
                        <li>Citizen receives FREE SMS confirmation</li>
                        <li>Appointment added to queue (no payment needed)</li>
                        <li>Print/write confirmation slip for citizen</li>
                    </ul>
                </div>

                {/* Encourage Online Booking */}
                <div className="bg-purple-50 border border-purple-200 rounded-lg p-3 text-xs text-purple-700">
                    <strong>💡 Tip:</strong> Encourage citizen to book online next time at <strong>teraye.com</strong> for more convenience!
                </div>
            </form>
        </Modal>
    );
}