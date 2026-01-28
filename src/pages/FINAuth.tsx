import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axiosInstance from '../api/axios';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '../components/LanguageSwitcher';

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

export default function FINAuth() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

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

            // Exchange code for token or verified data
            const response = await axiosInstance.post('/verifayda/auth', {
                code,
                code_verifier: codeVerifier,
                state
            });

            // Clear session storage
            sessionStorage.removeItem('fin_code_verifier');
            sessionStorage.removeItem('fin_state');

            if (response.data.action === 'login') {
                // ✅ Existing user → Auto-login
                const { token, user } = response.data;

                // Store auth data
                localStorage.setItem('token', token);
                localStorage.setItem('role', user.role);

                // Trigger auth change event
                window.dispatchEvent(new Event('auth-change'));

                // Redirect to dashboard
                if (user.role === 'CUSTOMER') {
                    navigate('/book');
                } else {
                    navigate('/');
                }
            } else if (response.data.action === 'register') {
                // ✅ New user → Show set password page
                const { verifiedData } = response.data;

                // Store verified data temporarily
                sessionStorage.setItem('fin_verified_data', JSON.stringify(verifiedData));

                // Navigate to set password page
                navigate('/fin-auth/set-password');
            }
        } catch (err: any) {
            console.error('FIN auth error:', err);
            setError(err.response?.data?.message || 'Authentication failed. Please try again.');
            setLoading(false);
        }
    };

    const initiateAuth = async () => {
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
                redirect_uri: import.meta.env.VITE_VERIFAYDA_REDIRECT_URI || window.location.origin + '/fin-auth',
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
            setError('Failed to initiate authentication. Please try again.');
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-blue-50 to-indigo-100 flex items-center justify-center p-4 relative overflow-hidden">
            {/* Language Switcher */}
            <div className="absolute top-4 right-4 z-20">
                <LanguageSwitcher />
            </div>

            {/* Animated background elements - hidden on mobile */}
            <div className="hidden md:block absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-20 left-10 w-72 h-72 bg-green-200/30 rounded-full blur-3xl animate-pulse"></div>
                <div className="absolute bottom-20 right-10 w-96 h-96 bg-blue-200/30 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }}></div>
                <div className="absolute top-1/2 left-1/2 w-64 h-64 bg-yellow-200/20 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '2s' }}></div>
            </div>

            <div className="max-w-5xl w-full relative z-10">
                <div className="grid md:grid-cols-2 gap-6 md:gap-8 items-center">
                    {/* Left side - Hero content (compact on mobile) */}
                    <div className="text-center md:text-left space-y-3 md:space-y-6 p-4 md:p-8">
                        <div className="inline-block">
                            <div className="text-5xl md:text-8xl mb-2 md:mb-4 drop-shadow-lg">⏰</div>
                        </div>
                        <h1 className="text-3xl md:text-5xl lg:text-6xl font-black text-gray-900 leading-tight">
                            {t('finAuth.heroTitle', 'No more long lines.')}
                            <span className="block text-transparent bg-clip-text bg-gradient-to-r from-green-600 via-blue-600 to-indigo-600 mt-1 md:mt-2">
                                {t('finAuth.heroSubtitle', 'Book your spot online!')}
                            </span>
                        </h1>
                        <p className="text-base md:text-xl text-gray-600 leading-relaxed">
                            {t('finAuth.heroDescription', 'Save your place in line from home. Show up when it\'s your turn. Skip the wait!')}
                        </p>

                        {/* Simple benefits - grid on mobile */}
                        <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2 md:gap-4 pt-2 md:pt-4">
                            <div className="flex items-center gap-2 bg-white/60 backdrop-blur-sm px-3 md:px-4 py-2 rounded-full">
                                <span className="text-xl md:text-2xl">📱</span>
                                <span className="text-xs md:text-sm font-semibold text-gray-700">{t('finAuth.benefit1', 'Book from anywhere')}</span>
                            </div>
                            <div className="flex items-center gap-2 bg-white/60 backdrop-blur-sm px-3 md:px-4 py-2 rounded-full">
                                <span className="text-xl md:text-2xl">⏱️</span>
                                <span className="text-xs md:text-sm font-semibold text-gray-700">{t('finAuth.benefit2', 'Know your wait time')}</span>
                            </div>
                            <div className="flex items-center gap-2 bg-white/60 backdrop-blur-sm px-3 md:px-4 py-2 rounded-full">
                                <span className="text-xl md:text-2xl">✨</span>
                                <span className="text-xs md:text-sm font-semibold text-gray-700">{t('finAuth.benefit3', 'Show up on time')}</span>
                            </div>
                        </div>
                    </div>

                    {/* Right side - Auth card */}
                    <div className="bg-white/90 backdrop-blur-xl rounded-2xl md:rounded-3xl shadow-2xl p-6 md:p-8 border border-white/20">
                        {!loading && !searchParams.get('code') && (
                            <div className="space-y-4 md:space-y-6">
                                <div className="text-center mb-3 md:mb-6">
                                    <h2 className="text-xl md:text-2xl font-bold text-gray-900 mb-1 md:mb-2">
                                        {t('finAuth.welcomeTitle', 'Welcome to ተራ - Tera')}
                                    </h2>
                                    <p className="text-sm md:text-base text-gray-600">
                                        {t('finAuth.welcomeSubtitle', 'Get started in seconds')}
                                    </p>
                                </div>

                                {/* Primary CTA */}
                                <button
                                    onClick={initiateAuth}
                                    disabled={loading}
                                    className="group w-full bg-gradient-to-r from-green-600 via-emerald-600 to-teal-600 text-white px-6 md:px-8 py-4 md:py-5 rounded-xl md:rounded-2xl font-bold text-base md:text-lg hover:from-green-700 hover:via-emerald-700 hover:to-teal-700 transition-all shadow-xl hover:shadow-2xl hover:scale-[1.02] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 flex items-center justify-center gap-2 md:gap-3 relative overflow-hidden"
                                >
                                    <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000"></div>
                                    <svg className="w-6 h-6 md:w-7 md:h-7 relative z-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                                    </svg>
                                    <span className="relative z-10">{t('finAuth.button', 'Continue with VeriFayda')}</span>
                                </button>

                                {/* Feature highlights */}
                                <div className="space-y-2 md:space-y-3 py-3 md:py-4">
                                    <div className="flex items-start gap-2 md:gap-3">
                                        <div className="text-2xl md:text-3xl flex-shrink-0">⚡</div>
                                        <div>
                                            <h4 className="font-semibold text-sm md:text-base text-gray-900">{t('finAuth.feature1Title', 'Sign in super fast')}</h4>
                                            <p className="text-xs md:text-sm text-gray-600">{t('finAuth.feature1Desc', 'Use your National ID - done in 10 seconds')}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-2 md:gap-3">
                                        <div className="text-2xl md:text-3xl flex-shrink-0">🎯</div>
                                        <div>
                                            <h4 className="font-semibold text-sm md:text-base text-gray-900">{t('finAuth.feature2Title', 'No forms to fill')}</h4>
                                            <p className="text-xs md:text-sm text-gray-600">{t('finAuth.feature2Desc', 'Your info comes from your ID automatically')}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-2 md:gap-3">
                                        <div className="text-2xl md:text-3xl flex-shrink-0">🔒</div>
                                        <div>
                                            <h4 className="font-semibold text-sm md:text-base text-gray-900">{t('finAuth.feature3Title', 'Safe and secure')}</h4>
                                            <p className="text-xs md:text-sm text-gray-600">{t('finAuth.feature3Desc', 'Protected by government security')}</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="relative py-2">
                                    <div className="absolute inset-0 flex items-center">
                                        <div className="w-full border-t border-gray-200"></div>
                                    </div>
                                    <div className="relative flex justify-center text-xs md:text-sm">
                                        <span className="px-3 bg-white text-gray-500 font-medium">{t('finAuth.businessPrompt', 'Business user?')}</span>
                                    </div>
                                </div>

                                <button
                                    onClick={() => navigate('/login')}
                                    className="w-full border-2 border-gray-300 text-gray-700 px-4 md:px-6 py-2.5 md:py-3 rounded-lg md:rounded-xl text-sm md:text-base font-semibold hover:bg-gray-50 hover:border-gray-400 transition-all hover:shadow-md"
                                >
                                    {t('finAuth.businessLogin', 'Sign in as Staff / Provider / Admin')} →
                                </button>
                            </div>
                        )}

                        {loading && (
                            <div className="text-center py-8 md:py-12">
                                <div className="inline-block h-12 w-12 md:h-16 md:w-16 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent mb-3 md:mb-4"></div>
                                <p className="text-base md:text-lg font-semibold text-gray-700">{t('finAuth.processing', 'Authenticating...')}</p>
                                <p className="text-xs md:text-sm text-gray-500 mt-2">{t('finAuth.connecting', 'Securely connecting to VeriFayda')}</p>
                            </div>
                        )}

                        {error && (
                            <div className="bg-red-50 border-2 border-red-200 text-red-700 px-4 md:px-6 py-3 md:py-4 rounded-xl md:rounded-2xl">
                                <div className="flex items-start gap-2 md:gap-3">
                                    <svg className="w-5 h-5 md:w-6 md:h-6 text-red-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                    <div className="flex-1">
                                        <p className="font-bold text-base md:text-lg">{t('finAuth.errorTitle', 'Authentication Failed')}</p>
                                        <p className="text-xs md:text-sm mt-1">{error}</p>
                                        <button
                                            onClick={() => {
                                                setError('');
                                                navigate('/fin-auth');
                                            }}
                                            className="mt-3 md:mt-4 bg-red-600 text-white px-4 md:px-6 py-2 rounded-lg font-semibold hover:bg-red-700 transition text-xs md:text-sm"
                                        >
                                            {t('finAuth.tryAgain', 'Try Again')}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="mt-6 md:mt-8 text-center text-xs text-gray-500 space-y-2">
                            <p className="flex items-center justify-center gap-2">
                                <svg className="w-3 h-3 md:w-4 md:h-4" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                </svg>
                                {t('finAuth.poweredBy', 'Powered by')} <span className="font-semibold text-gray-700">VeriFayda eSignet</span>
                            </p>
                            <p className="text-gray-400 text-[10px] md:text-xs">
                                {t('finAuth.termsText', 'By continuing, you agree to our')} <a href="#" className="underline hover:text-gray-600">{t('finAuth.terms', 'Terms')}</a> {t('common.and', 'and')} <a href="#" className="underline hover:text-gray-600">{t('finAuth.privacy', 'Privacy Policy')}</a>
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
