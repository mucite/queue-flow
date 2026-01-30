import { useEffect, useState } from 'react';
import { Construction, Clock, X } from 'lucide-react';

interface MaintenanceData {
    message: string;
    estimatedTime?: string;
}

export default function MaintenanceMode() {
    const [maintenanceData, setMaintenanceData] = useState<MaintenanceData | null>(null);

    useEffect(() => {
        const handleMaintenanceMode = (event: Event) => {
            const customEvent = event as CustomEvent<MaintenanceData>;
            setMaintenanceData(customEvent.detail);
        };

        window.addEventListener('maintenance-mode', handleMaintenanceMode);

        return () => {
            window.removeEventListener('maintenance-mode', handleMaintenanceMode);
        };
    }, []);

    if (!maintenanceData) {
        return null;
    }

    const formatEstimatedTime = (isoString: string) => {
        try {
            const date = new Date(isoString);
            return date.toLocaleString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                hour12: true
            });
        } catch {
            return isoString;
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[9999] flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 text-center animate-in fade-in zoom-in duration-300 relative">
                {/* Close button for development */}
                {import.meta.env.DEV && (
                    <button
                        onClick={() => setMaintenanceData(null)}
                        className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors"
                        title="Dismiss (dev only)"
                    >
                        <X className="w-5 h-5" />
                    </button>
                )}

                {/* Icon */}
                <div className="flex justify-center mb-6">
                    <div className="w-20 h-20 bg-gradient-to-br from-amber-500 to-orange-500 rounded-full flex items-center justify-center shadow-lg">
                        <Construction className="w-10 h-10 text-white" strokeWidth={2.5} />
                    </div>
                </div>

                {/* Title */}
                <h2 className="text-2xl font-bold text-gray-900 mb-3">
                    System Maintenance
                </h2>

                {/* Message */}
                <p className="text-gray-600 mb-6 leading-relaxed">
                    {maintenanceData.message}
                </p>

                {/* Estimated Time */}
                {maintenanceData.estimatedTime && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6">
                        <div className="flex items-center justify-center gap-2 text-amber-900">
                            <Clock className="w-5 h-5" strokeWidth={2.5} />
                            <div className="text-sm">
                                <p className="font-semibold">Estimated Return:</p>
                                <p className="text-amber-800">
                                    {formatEstimatedTime(maintenanceData.estimatedTime)}
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {/* Refresh Button */}
                <button
                    onClick={() => window.location.reload()}
                    className="w-full bg-gradient-to-r from-amber-600 to-orange-500 hover:from-amber-700 hover:to-orange-600 text-white px-6 py-3 rounded-xl font-bold transition-all shadow-md hover:shadow-lg"
                >
                    Refresh Page
                </button>

                {/* Footer */}
                <p className="text-xs text-gray-500 mt-6">
                    Thank you for your patience. We're working to improve your experience.
                </p>
            </div>
        </div>
    );
}
