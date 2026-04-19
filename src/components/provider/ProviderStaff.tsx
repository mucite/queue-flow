import { useTranslation } from 'react-i18next';
import { useMemo, useState, memo } from 'react';
import Select from '../ui/Select';
import { useProviderDashboard } from '../../contexts/ProviderDashboardContext';

const ProviderStaff = memo(function ProviderStaff() {
    const { t } = useTranslation();
    const {
        staff,
        services,
        staffForm,
        editingStaffId,
        staffEditForm,
        staffError,
        staffSuccess,
        handleCreateStaff,
        handleStaffChange,
        openEditStaff,
        handleUpdateStaff,
        handleStaffEditChange,
        openConfirm,
        toggleServiceSelection,
        setEditingStaffId
    } = useProviderDashboard();

    const [addPhoneError, setAddPhoneError] = useState('');
    const [addPasswordError, setAddPasswordError] = useState('');
    const [editPhoneError, setEditPhoneError] = useState('');
    const [editPasswordError, setEditPasswordError] = useState('');

    // Generate desk options from all services
    const deskOptions = useMemo(() => {
        const options: { value: string; label: string }[] = [
            { value: '', label: t('providerDashboard.selectDesk') }
        ];

        services.forEach(service => {
            const deskCount = service.deskCount || 0;
            for (let i = 1; i <= deskCount; i++) {
                options.push({
                    value: String(i),
                    label: `${t('providerDashboard.desk')} ${i} - ${service.name}`
                });
            }
        });

        return options;
    }, [services, t]);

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
            setAddPhoneError('Phone must start with 09 or 07 and be 10 digits');
            return;
        }

        if (staffForm.password.length < 6) {
            setAddPasswordError('Password must be at least 6 characters');
            return;
        }

        setAddPhoneError('');
        setAddPasswordError('');
        handleCreateStaff(e);
    };

    // Validate Edit form
    const handleEditSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        const phoneRegex = /^(09|07)\d{8}$/;
        if (!phoneRegex.test(staffEditForm.phone)) {
            setEditPhoneError('Phone must start with 09 or 07 and be 10 digits');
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

    return (
        <div className="space-y-6">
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
            <div className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
                <h3 className="text-lg font-semibold">{t('providerDashboard.staffTitle')}</h3>
                {staff.length === 0 ? (
                    <p className="text-sm text-gray-500">{t('providerDashboard.noStaff')}</p>
                ) : (
                    <div className="text-sm text-gray-600 mb-2">
                        {staff.length} {staff.length === 1 ? t('providerDashboard.staffMember') : t('providerDashboard.staffMember') + 's'}
                    </div>
                )}

                {staff.map(member => (
                    <div key={member._id} className="border-2 border-gray-100 rounded-xl p-4">
                        {editingStaffId === member._id ? (
                            <form onSubmit={handleEditSubmit} className="space-y-4">
                                <div className="grid sm:grid-cols-3 gap-4">
                                    <input
                                        className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold"
                                        placeholder={t('providerDashboard.firstName')}
                                        value={staffEditForm.firstName}
                                        onChange={e => handleStaffEditChange('firstName', e.target.value)}
                                        required
                                    />
                                    <input
                                        className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold"
                                        placeholder={t('providerDashboard.fatherName')}
                                        value={staffEditForm.fatherName}
                                        onChange={e => handleStaffEditChange('fatherName', e.target.value)}
                                        required
                                    />
                                    <input
                                        className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold"
                                        placeholder={t('providerDashboard.grandfatherName')}
                                        value={staffEditForm.grandfatherName}
                                        onChange={e => handleStaffEditChange('grandfatherName', e.target.value)}
                                        required
                                    />
                                </div>
                                <div>
                                    <input
                                        type="tel"
                                        className={`w-full border ${editPhoneError ? 'border-red-500' : 'border-gray-200'} bg-white p-3 rounded-xl text-sm font-semibold`}
                                        placeholder={t('providerDashboard.phone')}
                                        value={staffEditForm.phone}
                                        onChange={handleEditPhoneChange}
                                    />
                                    {editPhoneError && <p className="text-xs text-red-600 mt-1">{editPhoneError}</p>}
                                </div>
                                <input
                                    className="w-full border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold"
                                    placeholder={t('providerDashboard.roleTitle')}
                                    value={staffEditForm.roleTitle}
                                    onChange={e => handleStaffEditChange('roleTitle', e.target.value)}
                                />
                                <div>
                                    <input
                                        type="password"
                                        className={`w-full border ${editPasswordError ? 'border-red-500' : 'border-gray-200'} bg-white p-3 rounded-xl text-sm font-semibold`}
                                        placeholder={t('providerDashboard.newPassword')}
                                        autoCapitalize="off"
                                        autoCorrect="off"
                                        spellCheck={false}
                                        autoComplete="new-password"
                                        value={staffEditForm.password}
                                        onChange={e => {
                                            const value = e.target.value;
                                            handleStaffEditChange('password', value);
                                            if (value.length > 0 && value.length < 6) {
                                                setEditPasswordError('Password must be at least 6 characters');
                                            } else if (value.length >= 6 && !/^(?=.*[a-zA-Z])(?=.*\d).{6,}$/.test(value)) {
                                                setEditPasswordError('Password must contain at least one letter and one number');
                                            } else {
                                                setEditPasswordError('');
                                            }
                                        }}
                                    />
                                    {editPasswordError && <p className="text-xs text-red-600 mt-1">{editPasswordError}</p>}
                                    {!editPasswordError && staffEditForm.password.length === 0 && (
                                        <p className="text-xs text-gray-500 mt-1">Min 6 characters with at least one letter and one number</p>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-gray-600 mb-2">
                                        {t('providerDashboard.deskNumberOptional')}
                                    </label>
                                    <Select
                                        value={staffEditForm.deskNumber}
                                        onChange={(val) => handleStaffEditChange('deskNumber', val)}
                                        options={deskOptions}
                                    />
                                </div>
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
                                <div className="flex justify-between items-start mb-3">
                                    <div>
                                        <h4 className="text-lg font-bold text-gray-900">
                                            {member.firstName} {member.fatherName} {member.grandfatherName}
                                        </h4>
                                        <p className="text-sm text-gray-600">{member.phone}</p>
                                        {member.staffRoleTitle && (
                                            <p className="text-xs text-blue-600 font-semibold mt-1">{member.staffRoleTitle}</p>
                                        )}
                                    </div>
                                    {member.assignedDeskNumber && (
                                        <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-bold">
                                            {t('providerDashboard.deskNumber', { number: member.assignedDeskNumber })}
                                        </span>
                                    )}
                                </div>
                                {member.assignedServiceIds && member.assignedServiceIds.length > 0 && (
                                    <div className="mb-3">
                                        <div className="text-xs font-semibold text-gray-500 mb-1">{t('providerDashboard.assignedServices')}</div>
                                        <div className="flex flex-wrap gap-2">
                                            {member.assignedServiceIds.map((service: any) => (
                                                <span key={service._id} className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs">
                                                    {service.name}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => openEditStaff(member)}
                                        className="flex-1 bg-blue-50 border border-blue-200 text-blue-700 px-3 py-2 rounded-lg text-xs font-semibold hover:bg-blue-100"
                                    >
                                        {t('common.edit')}
                                    </button>
                                    <button
                                        onClick={() => openConfirm('DELETE_STAFF', { id: member._id, name: `${member.firstName} ${member.fatherName}` })}
                                        className="flex-1 bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-xs font-semibold hover:bg-red-100"
                                    >
                                        {t('common.delete')}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                ))}

                {/* Add New Staff Form */}
                <div className="border-t-2 border-gray-200 pt-4 mt-6">
                    <h4 className="text-md font-semibold mb-3">{t('providerDashboard.addNewStaff')}</h4>
                    <form onSubmit={handleAddSubmit} className="space-y-4">
                        <div className="grid sm:grid-cols-3 gap-4">
                            <input
                                className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                placeholder={t('providerDashboard.firstName')}
                                value={staffForm.firstName}
                                onChange={e => handleStaffChange('firstName', e.target.value)}
                                required
                            />
                            <input
                                className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                placeholder={t('providerDashboard.fatherName')}
                                value={staffForm.fatherName}
                                onChange={e => handleStaffChange('fatherName', e.target.value)}
                                required
                            />
                            <input
                                className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                placeholder={t('providerDashboard.grandfatherName')}
                                value={staffForm.grandfatherName}
                                onChange={e => handleStaffChange('grandfatherName', e.target.value)}
                                required
                            />
                        </div>
                        <div>
                            <input
                                type="tel"
                                className={`w-full border ${addPhoneError ? 'border-red-500' : 'border-gray-200'} bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none`}
                                placeholder={t('providerDashboard.phone')}
                                value={staffForm.phone}
                                onChange={handleAddPhoneChange}
                            />
                            {addPhoneError && <p className="text-xs text-red-600 mt-1">{addPhoneError}</p>}
                        </div>
                        <div>
                            <input
                                type="password"
                                className={`w-full border ${addPasswordError ? 'border-red-500' : 'border-gray-200'} bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none`}
                                placeholder={t('providerDashboard.password')}
                                autoCapitalize="off"
                                autoCorrect="off"
                                spellCheck={false}
                                autoComplete="new-password"
                                value={staffForm.password}
                                onChange={e => {
                                    const value = e.target.value;
                                    handleStaffChange('password', value);
                                    if (value.length > 0 && value.length < 6) {
                                        setAddPasswordError('Password must be at least 6 characters');
                                    } else if (value.length >= 6 && !/^(?=.*[a-zA-Z])(?=.*\d).{6,}$/.test(value)) {
                                        setAddPasswordError('Password must contain at least one letter and one number');
                                    } else {
                                        setAddPasswordError('');
                                    }
                                }}
                            />
                            {addPasswordError && <p className="text-xs text-red-600 mt-1">{addPasswordError}</p>}
                            {!addPasswordError && staffForm.password.length === 0 && (
                                <p className="text-xs text-gray-500 mt-1">Min 6 characters with at least one letter and one number</p>
                            )}
                        </div>
                        <input
                            className="w-full border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                            placeholder={t('providerDashboard.roleTitleOptional')}
                            value={staffForm.roleTitle}
                            onChange={e => handleStaffChange('roleTitle', e.target.value)}
                        />
                        {services.length > 0 && (
                            <div>
                                <div className="text-xs font-semibold text-gray-500 mb-2">{t('providerDashboard.assignToServices')}</div>
                                <div className="flex flex-wrap gap-2">
                                    {services.map((service: any) => (
                                        <button
                                            key={service._id}
                                            type="button"
                                            onClick={() => handleStaffChange('serviceIds', toggleServiceSelection(staffForm.serviceIds, service._id))}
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
                            </div>
                        )}
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-2">
                                {t('providerDashboard.deskNumberOptional')}
                            </label>
                            <Select
                                value={staffForm.deskNumber}
                                onChange={(val) => handleStaffChange('deskNumber', val)}
                                options={deskOptions}
                            />
                        </div>
                        <button type="submit" className="w-full bg-blue-600 text-white px-4 py-3 rounded-xl font-bold hover:bg-blue-700 transition">
                            {t('providerDashboard.addStaff')}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
});

export default ProviderStaff;