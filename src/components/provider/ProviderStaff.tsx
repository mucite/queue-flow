import { useTranslation } from 'react-i18next';
import { useMemo, useState, memo } from 'react';
import { Plus } from 'lucide-react';
import StaffFormFields from './StaffFormFields';
import { Field } from '../ui/Field';
import { useProviderDashboard } from '../../contexts/providerDashboardShared';
import { placeLabel, placeWord } from '../../data/categories';

const ProviderStaff = memo(function ProviderStaff() {
    const { t, i18n } = useTranslation();
    const {
        staff,
        services,
        staffForm,
        editingStaffId,
        staffEditForm,
        staffError,
        staffSuccess,
        handleCreateStaff,
        resetStaffPassword,
        issuedCredential,
        dismissIssuedCredential,
        handleStaffChange,
        openEditStaff,
        handleUpdateStaff,
        handleStaffEditChange,
        openConfirm,
        toggleServiceSelection,
        setEditingStaffId
    } = useProviderDashboard();

    const [addPhoneError, setAddPhoneError] = useState('');
    const [addServiceError, setAddServiceError] = useState('');
    const [editPhoneError, setEditPhoneError] = useState('');
    const [editPasswordError, setEditPasswordError] = useState('');
    const [addOpenAt, setAddOpenAt] = useState<number | null>(null);
    const addFormOpen = staff.length === 0 || addOpenAt === staff.length;

    // A window only means something where a service has more than one desk.
    // The saved value is just the number, so list each number once.
    // The business's sector names its places: room, chair, office or window
    const sector = services.find(service => service.category)?.category;
    const deskOptions = useMemo(() => {
        const maxDesks = Math.max(0, ...services.map(service => service.deskCount || 1));
        if (maxDesks <= 1) return [];
        return [
            { value: '', label: t('providerDashboard.selectPlace', { place: placeWord(sector, i18n.language) }) },
            ...Array.from({ length: maxDesks }, (_, i) => ({
                value: String(i + 1),
                label: placeLabel(sector, i18n.language, i + 1),
            })),
        ];
    }, [services, t, sector, i18n.language]);
    const windowsInUse = deskOptions.length > 0;

    // Phone validation handler for Add form
    const handleAddPhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const digits = e.target.value.replace(/\D/g, '');
        let formatted = digits;

        if (digits.length > 0 && digits[0] !== '0') {
            formatted = '';
        } else if (digits.length > 1 && !['7', '9'].includes(digits[1])) {
            formatted = digits[0];
        } else {
            formatted = digits.slice(0, 10);
        }

        handleStaffChange('phone', formatted);
        setAddPhoneError('');
    };

    // Phone validation handler for Edit form
    const handleEditPhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const digits = e.target.value.replace(/\D/g, '');
        let formatted = digits;

        if (digits.length > 0 && digits[0] !== '0') {
            formatted = '';
        } else if (digits.length > 1 && !['7', '9'].includes(digits[1])) {
            formatted = digits[0];
        } else {
            formatted = digits.slice(0, 10);
        }

        handleStaffEditChange('phone', formatted);
        setEditPhoneError('');
    };

    // Validate Add form
    const handleAddSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        const phoneRegex = /^(09|07)\d{8}$/;
        if (!phoneRegex.test(staffForm.phone)) {
            setAddPhoneError(t('providerDashboard.phoneFormatError', 'Phone must start with 09 or 07 and be 10 digits'));
            return;
        }

        // The endpoint refuses staff with no service ("Service assignment is
        // required for staff"), but the form let it through, so filling this in
        // and pressing Add returned a 400 with no clue which part was wrong.
        if (services.length > 0 && staffForm.serviceIds.length === 0) {
            setAddServiceError(t('providerDashboard.assignAtLeastOneService', 'Choose at least one service for this staff member.'));
            return;
        }

        setAddPhoneError('');
        setAddServiceError('');
        handleCreateStaff(e);
    };

    // Validate Edit form
    const handleEditSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        const phoneRegex = /^(09|07)\d{8}$/;
        if (!phoneRegex.test(staffEditForm.phone)) {
            setEditPhoneError(t('providerDashboard.phoneFormatError', 'Phone must start with 09 or 07 and be 10 digits'));
            return;
        }

        if (staffEditForm.password && staffEditForm.password.length < 6) {
            setEditPasswordError('Password must be at least 6 characters');
            return;
        }

        setEditPhoneError('');
        setEditPasswordError('');
        handleUpdateStaff(e);
    };

    const credentialPanel = issuedCredential && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-xl p-4 mb-4">
            <div className="text-sm font-bold text-amber-900">
                {t('providerDashboard.credentialTitle', 'Password for {{name}}', { name: issuedCredential.name })}
            </div>
            <div className="mt-2 flex items-center gap-2 flex-wrap">
                <code className="px-3 py-2 bg-white border border-amber-300 rounded-lg font-mono text-base tracking-wider text-gray-900">
                    {issuedCredential.password}
                </code>
                <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(issuedCredential.password)}
                    className="px-3 py-2 bg-amber-600 text-white rounded-lg text-xs font-bold hover:bg-amber-700"
                >
                    {t('common.copy', 'Copy')}
                </button>
                <button
                    type="button"
                    onClick={dismissIssuedCredential}
                    className="px-3 py-2 border border-amber-300 text-amber-800 rounded-lg text-xs font-bold hover:bg-amber-100"
                >
                    {t('common.done', 'Done')}
                </button>
            </div>
            {/* Shown once and not recoverable: the server stores only a hash. */}
            <p className="text-xs text-amber-800 mt-2">
                {t('providerDashboard.credentialNote', 'Give this to them now, it is shown only once. They will be asked to choose their own password when they first sign in.')}
            </p>
        </div>
    );

    return (
        <div className="space-y-6">
            {credentialPanel}
            {/* Success/Error Messages */}
            {staffError && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium">
                    {staffError}
                </div>
            )}
            {staffSuccess && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm font-medium">
                    {staffSuccess}
                </div>
            )}

            {/* Staff List */}
            <div className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between gap-3">
                    <h3 className="text-lg font-bold text-gray-900">
                        {t('providerDashboard.staffTitle')}
                        {staff.length > 0 && <span className="ml-2 text-sm font-semibold text-gray-400">{staff.length}</span>}
                    </h3>
                    {staff.length > 0 && !addFormOpen && (
                        <button
                            type="button"
                            onClick={() => setAddOpenAt(staff.length)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700"
                        >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                            {t('providerDashboard.addStaffButton', 'Add staff')}
                        </button>
                    )}
                </div>
                {staff.length === 0 && <p className="text-sm text-gray-500">{t('providerDashboard.noStaff')}</p>}

                {staff.map(member => (
                    <div key={member._id} className="border border-gray-100 rounded-xl p-4">
                        {editingStaffId === member._id ? (
                            <form onSubmit={handleEditSubmit} className="space-y-4">
                                <StaffFormFields
                                    placeTitle={placeLabel(sector, i18n.language)}
                                    form={staffEditForm}
                                    onChange={handleStaffEditChange}
                                    onPhoneChange={handleEditPhoneChange}
                                    phoneError={editPhoneError}
                                    deskOptions={deskOptions}
                                />

                                {/* Left blank, the password is unchanged. The server
                                    generates the original one, so this is only ever a reset. */}
                                <Field
                                    label={t('providerDashboard.newPassword')}
                                    optional
                                    type="password"
                                    hint={t('providerDashboard.staffPasswordRule')}
                                    error={editPasswordError || undefined}
                                    autoCapitalize="off"
                                    autoCorrect="off"
                                    spellCheck={false}
                                    autoComplete="new-password"
                                    value={staffEditForm.password}
                                    onChange={e => {
                                        const value = e.target.value;
                                        handleStaffEditChange('password', value);
                                        if (value.length > 0 && value.length < 6) {
                                            setEditPasswordError(t('providerDashboard.passwordTooShort', 'Password must be at least 6 characters'));
                                        } else if (value.length >= 6 && !/^(?=.*[a-zA-Z])(?=.*\d).{6,}$/.test(value)) {
                                            setEditPasswordError(t('providerDashboard.passwordNeedsLetterDigit', 'Password must contain at least one letter and one number'));
                                        } else {
                                            setEditPasswordError('');
                                        }
                                    }}
                                />
                                <div className="flex gap-2">
                                    <button type="submit" className="flex-1 bg-green-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-green-700">
                                        {t('providerDashboard.saveChanges')}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setEditingStaffId(null)}
                                        className="flex-1 bg-gray-200 text-gray-700 px-4 py-2 rounded-lg font-semibold hover:bg-gray-300"
                                    >
                                        {t('common.cancel')}
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <div>
                                <div className="min-w-0">
                                    <h4 className="font-bold text-gray-900">
                                        {member.firstName} {member.fatherName} {member.grandfatherName}
                                        {member.staffRoleTitle && <span className="ml-2 text-xs font-semibold text-blue-600">{member.staffRoleTitle}</span>}
                                    </h4>
                                    <p className="text-sm text-gray-500">{member.phone}</p>
                                    {((member.assignedServiceIds && member.assignedServiceIds.length > 0) || (windowsInUse && member.assignedDeskNumber)) && (
                                        <p className="text-sm text-gray-700 mt-1">
                                            {(member.assignedServiceIds || []).map((service) => service.name).filter(Boolean).join(', ')}
                                            {windowsInUse && member.assignedDeskNumber ? (
                                                <span className="text-gray-500">
                                                    {member.assignedServiceIds?.length ? ' · ' : ''}{placeLabel(sector, i18n.language, member.assignedDeskNumber)}
                                                </span>
                                            ) : null}
                                        </p>
                                    )}
                                </div>
                                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                                    <button
                                        onClick={() => openEditStaff(member)}
                                        className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm font-semibold text-gray-800 hover:bg-gray-50"
                                    >
                                        {t('common.edit')}
                                    </button>
                                    <button
                                        onClick={() => resetStaffPassword(member)}
                                        className="text-sm font-semibold text-blue-600 hover:text-blue-800"
                                    >
                                        {t('providerDashboard.resetPassword', 'Reset password')}
                                    </button>
                                    <button
                                        onClick={() => openConfirm('DELETE_STAFF', { id: member._id, name: `${member.firstName} ${member.fatherName}` })}
                                        className="ml-auto text-sm font-semibold text-gray-400 hover:text-red-600"
                                    >
                                        {t('common.delete')}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                ))}

                {/* Add New Staff Form: on demand, closes once the new member is listed */}
                {addFormOpen && (
                <div className={staff.length > 0 ? 'border-t border-gray-100 pt-4' : ''}>
                    <div className="flex items-center justify-between mb-3">
                        <h4 className="font-bold text-gray-900">{t('providerDashboard.addNewStaff')}</h4>
                        {staff.length > 0 && (
                            <button type="button" onClick={() => setAddOpenAt(null)} className="text-sm font-semibold text-gray-500 hover:text-gray-800">
                                {t('common.cancel')}
                            </button>
                        )}
                    </div>
                    <form onSubmit={handleAddSubmit} className="space-y-4">
                        <StaffFormFields
                                    placeTitle={placeLabel(sector, i18n.language)}
                            form={staffForm}
                            onChange={handleStaffChange}
                            onPhoneChange={handleAddPhoneChange}
                            phoneError={addPhoneError}
                            deskOptions={deskOptions}
                        />

                        {services.length > 0 && (
                            <div>
                                <div className="text-sm font-medium text-gray-700 mb-2">{t('providerDashboard.assignToServices')}</div>
                                <div className="flex flex-wrap gap-2">
                                    {services.map((service) => (
                                        <button
                                            key={service._id}
                                            type="button"
                                            aria-pressed={staffForm.serviceIds.includes(service._id)}
                                            onClick={() => {
                                                setAddServiceError('');
                                                handleStaffChange('serviceIds', toggleServiceSelection(staffForm.serviceIds, service._id));
                                            }}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                                                staffForm.serviceIds.includes(service._id)
                                                    ? 'bg-blue-600 text-white border-blue-600'
                                                    : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                                            }`}
                                        >
                                            {service.name}
                                        </button>
                                    ))}
                                </div>
                                {addServiceError && <p role="alert" className="text-sm text-red-600 mt-2">{addServiceError}</p>}
                            </div>
                        )}
                        <button type="submit" className="w-full bg-blue-600 text-white px-4 py-3 rounded-xl font-bold hover:bg-blue-700 transition">
                            {t('providerDashboard.addStaff')}
                        </button>
                    </form>
                </div>
                )}
            </div>
        </div>
    );
});

export default ProviderStaff;