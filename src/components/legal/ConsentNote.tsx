import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

/** "By continuing you agree to the Terms and the Privacy Policy", under a sign-up button. */
export default function ConsentNote() {
    const { i18n } = useTranslation();
    const am = i18n.language === 'am';
    const link = 'font-semibold text-emerald-700 underline';
    return am ? (
        <p className="mt-3 text-center text-xs text-gray-500">
            በመቀጠል በ<Link to="/am/terms" className={link}>የአጠቃቀም ደንቦች</Link> እና በ<Link to="/am/privacy" className={link}>የግላዊነት ፖሊሲ</Link> ይስማማሉ።
        </p>
    ) : (
        <p className="mt-3 text-center text-xs text-gray-500">
            By continuing you agree to the <Link to="/terms" className={link}>Terms of Use</Link> and the <Link to="/privacy" className={link}>Privacy Policy</Link>.
        </p>
    );
}
