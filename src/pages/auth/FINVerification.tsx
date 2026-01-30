import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axiosInstance from '../../api/axios';
import { useTranslation } from 'react-i18next';
import { BadgeCheck, CheckCircle, Loader2 } from 'lucide-react';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';

// PKCE helper functions
const generateCodeVerifier = (): string => {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return btoa(String.fromCharCode(...array))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
};

const generateCodeChallenge = async (codeVerifier: string): Promise<string> => {
    const encoder = new TextEncoder();
    const data = encoder.encode(codeVerifier);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const base64String = btoa(String.fromCharCode(...hashArray));
    return base64String
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
};

export default function FINVerification() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const [verifiedData, setVerifiedData] = useState<any>(null);

    // Check if this is a callback from VeriFayda
    useEffect(() => {
        const code = searchParams.get('code');
        const state = searchParams.get('state');

        if (code) {
            handleCallback(code, state);
        }
    }, [searchParams]);

    const handleCallback = async (code: string, state: string | null) => {
        setLoading(true);
        setError('');

        try {
            // Retrieve code verifier from session storage
            const codeVerifier = sessionStorage.getItem('fin_code_verifier');

            if (!codeVerifier) {
                throw new Error('Code verifier not found. Please try again.');
            }

            // Exchange code for token and get user info
            const response = await axiosInstance.post('/verifayda/callback', {
                code,
                code_verifier: codeVerifier,
                state
            });

            // Clear session storage
            sessionStorage.removeItem('fin_code_verifier');
            sessionStorage.removeItem('fin_state');

            setSuccess(true);
            setVerifiedData(response.data);

            // Redirect to profile or dashboard after 3 seconds
            setTimeout(() => {
                navigate('/book'); // Redirect to booking page
            }, 3000);
        } catch (err: any) {
            console.error('Verification error:', err);
            setError(err.response?.data?.message || 'FIN verification failed. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const initiateVerification = async () => {
        try {
            setLoading(true);
            setError('');

            // Generate PKCE parameters
            const codeVerifier = generateCodeVerifier();
            const codeChallenge = await generateCodeChallenge(codeVerifier);
            const state = Math.random().toString(36).substring(7);

            // Store for callback
            sessionStorage.setItem('fin_code_verifier', codeVerifier);
            sessionStorage.setItem('fin_state', state);

            // Build authorization URL
            const params = new URLSearchParams({
                client_id: import.meta.env.VITE_VERIFAYDA_CLIENT_ID || '',
                redirect_uri: import.meta.env.VITE_VERIFAYDA_REDIRECT_URI || window.location.origin + '/fin-verify',
                response_type: 'code',
                scope: 'openid profile email',
                acr_values: 'mosip:idp:acr:generated-code mosip:idp:acr:linked-wallet mosip:idp:acr:biometrics',
                claims: JSON.stringify({
                    userinfo: {
                        name: { essential: true },
                        phone: { essential: true },
                        email: { essential: true },
                        picture: { essential: true },
                        gender: { essential: true },
                        birthdate: { essential: true },
                        address: { essential: true }
                    },
                    id_token: {}
                }),
                code_challenge: codeChallenge,
                code_challenge_method: 'S256',
                display: 'page',
                nonce: Math.random().toString(36).substring(7),
                state,
                ui_locales: 'en'
            });

            const authUrl = `${import.meta.env.VITE_VERIFAYDA_AUTHORIZATION_ENDPOINT}?${params.toString()}`;

            // Redirect to VeriFayda
            window.location.href = authUrl;
        } catch (err: any) {
            console.error('Initiation error:', err);
            setError('Failed to initiate verification. Please try again.');
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <Header />
            <div className="flex-1 flex items-center justify-center p-4 pt-24 pb-12">
            <div className="max-w-2xl w-full space-y-6">
                <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm">
                    <h2 className="text-2xl font-bold text-gray-800 mb-4">
                        {t('finVerification.title', 'Verify with FIN')}
                    </h2>

                    {!success && !loading && !searchParams.get('code') && (
                        <div className="space-y-4">
                            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-sm text-emerald-700">
                                <h3 className="font-semibold mb-2">Why verify with FIN?</h3>
                                <ul className="list-disc ml-5 space-y-1">
                                    <li>Secure identity verification</li>
                                    <li>Access your verified profile information</li>
                                    <li>Faster booking process</li>
                                    <li>Auto-fill your details from national database</li>
                                </ul>
                            </div>

                            <div className="flex justify-center">
                                <button
                                    onClick={initiateVerification}
                                    disabled={loading}
                                    className="bg-gradient-to-r from-emerald-600 to-emerald-500 text-white px-6 py-3 rounded-lg font-semibold hover:from-emerald-700 hover:to-emerald-600 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                                >
                                    <BadgeCheck className="w-5 h-5" strokeWidth={2.5} />
                                    {t('finVerification.button', 'Verify with VeriFayda eSignet')}
                                </button>
                            </div>
                        </div>
                    )}

                    {loading && (
                        <div className="text-center py-8">
                            <Loader2 className="inline-block h-12 w-12 animate-spin text-emerald-600 mb-4" />
                            <p className="text-gray-600">{t('finVerification.processing', 'Verifying your identity...')}</p>
                        </div>
                    )}

                    {error && (
                        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl">
                            <p className="font-semibold">Error</p>
                            <p className="text-sm mt-1">{error}</p>
                            <button
                                onClick={() => navigate('/fin-verify')}
                                className="mt-3 text-sm text-red-600 underline hover:text-red-700"
                            >
                                Try again
                            </button>
                        </div>
                    )}

                    {success && verifiedData && (
                        <div className="space-y-4">
                            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-center">
                                <div className="flex justify-center mb-3">
                                    <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center">
                                        <CheckCircle className="w-10 h-10 text-emerald-600" />
                                    </div>
                                </div>
                                <h3 className="text-xl font-bold text-emerald-800 mb-2">
                                    {t('finVerification.success', 'Verification Successful!')}
                                </h3>
                                <p className="text-emerald-700 text-sm">
                                    Your FIN has been verified successfully.
                                </p>
                            </div>

                            {verifiedData.user && (
                                <div className="bg-gray-50 rounded-xl p-4 space-y-3">
                                    <h4 className="font-semibold text-gray-800">Your Verified Information:</h4>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                                        <div>
                                            <span className="text-gray-600">FIN:</span>
                                            <span className="ml-2 font-medium">{verifiedData.user.fin}</span>
                                        </div>
                                        <div>
                                            <span className="text-gray-600">Name:</span>
                                            <span className="ml-2 font-medium">
                                                {verifiedData.user.firstName} {verifiedData.user.fatherName} {verifiedData.user.grandfatherName}
                                            </span>
                                        </div>
                                        {verifiedData.user.email && (
                                            <div>
                                                <span className="text-gray-600">Email:</span>
                                                <span className="ml-2 font-medium">{verifiedData.user.email}</span>
                                            </div>
                                        )}
                                        {verifiedData.user.phone && (
                                            <div>
                                                <span className="text-gray-600">Phone:</span>
                                                <span className="ml-2 font-medium">{verifiedData.user.phone}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            <div className="text-center text-sm text-gray-600">
                                Redirecting you to booking page...
                            </div>
                        </div>
                    )}
                </div>

                <div className="text-center">
                    <button
                        onClick={() => navigate('/book')}
                        className="text-gray-600 hover:text-emerald-600 text-sm underline transition"
                    >
                        {t('finVerification.skip', 'Skip verification (book without FIN)')}
                    </button>
                </div>
            </div>
            </div>
            <Footer />
        </div>
    );
}
