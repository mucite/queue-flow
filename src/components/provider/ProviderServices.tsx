import { memo, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, Check, IdCard, MapPin } from 'lucide-react';
import EthiopianTimeInput from '../ui/EthiopianTimeInput';
import Select from '../ui/Select';
import { useProviderDashboard, ID_TYPE_LABELS, type IdType } from '../../contexts/ProviderDashboardContext';
import axiosInstance from '../../api/axios';
import { TIERS, isUnlimited, type TierKey } from '../../config/pricing';

interface BreakPeriod {
    startTime: string;
    endTime: string;
    type: 'lunch' | 'coffee' | 'meeting' | 'custom';
    label?: string;
    daysOfWeek?: number[];
}

const ProviderServices = memo(function ProviderServices() {
    const { t, i18n } = useTranslation();
    const lang = (i18n.language?.startsWith('am') ? 'am' : 'en') as 'am' | 'en';
    const {
        services,
        addServiceForm,
        editingServiceId,
        editForm,
        serviceError,
        serviceSuccess,
        copiedServiceId,
        copiedUnifiedLink,
        handleAddService,
        handleAddServiceChange,
        openEditService,
        handleUpdateService,
        handleEditChange,
        copyDisplayUrl,
        copyUnifiedUrl,
        openConfirm,
        toggleDaySelection,
        toggleAcceptedIdType,
        allIdTypes,
        unifiedDisplayUrl,
        setEditingServiceId,
        addBreakPeriod,
        removeBreakPeriod,
        updateBreakPeriod
    } = useProviderDashboard();

    const dayOptions = [
        { value: 1, label: t('providerDashboard.monday') },
        { value: 2, label: t('providerDashboard.tuesday') },
        { value: 3, label: t('providerDashboard.wednesday') },
        { value: 4, label: t('providerDashboard.thursday') },
        { value: 5, label: t('providerDashboard.friday') },
        { value: 6, label: t('providerDashboard.saturday') },
        { value: 0, label: t('providerDashboard.sunday') }
    ];

    const existingBranches = Array.from(
        new Set(
            services
                .map(s => (s.branch || '').trim())
                .filter(Boolean)
        )
    ).sort();
    const hasUnlabeledBranch = services.some(s => !(s.branch || '').trim());
    const branchesUsedCount = existingBranches.length + (hasUnlabeledBranch ? 1 : 0);

    const [tierKey, setTierKey] = useState<TierKey>('STARTER');
    useEffect(() => {
        axiosInstance.get('/subscriptions/me')
            .then(res => {
                const sub = res.data?.subscription;
                const active = sub?.status === 'ACTIVE' && sub?.currentPeriodEnd && new Date(sub.currentPeriodEnd).getTime() > Date.now();
                setTierKey(active ? (sub.tier as TierKey) : 'STARTER');
            })
            .catch(() => setTierKey('STARTER'));
    }, []);
    const tier = TIERS[tierKey];
    const branchCapLabel = isUnlimited(tier.maxBranches)
        ? t('common.unlimited', 'Unlimited')
        : String(tier.maxBranches);

    const slotIntervalOptions = [
        { value: '15', label: '15 minutes' },
        { value: '20', label: '20 minutes' },
        { value: '30', label: '30 minutes' },
        { value: '45', label: '45 minutes' },
        { value: '60', label: '60 minutes' }
    ];

    return (
        <div className="space-y-6">
            {existingBranches.length > 0 && (
                <datalist id="existing-branches">
                    {existingBranches.map(b => <option key={b} value={b} />)}
                </datalist>
            )}
            {/* Service Success/Error Messages */}
            {serviceError && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium">
                    {serviceError}
                </div>
            )}
            {serviceSuccess && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm font-medium">
                    {serviceSuccess}
                </div>
            )}

            {/* Unified Display Link */}
            {services.length > 1 && unifiedDisplayUrl && (
                <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
                    <div className="text-sm font-semibold text-blue-900 mb-2">{t('providerDashboard.unifiedDisplayLink')}</div>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={() => copyUnifiedUrl('PUBLIC')}
                            className={`flex-1 px-4 py-2 rounded-lg text-sm font-semibold transition ${
                                copiedUnifiedLink === 'PUBLIC'
                                    ? 'bg-green-600 text-white'
                                    : 'bg-white border border-blue-300 text-blue-700 hover:bg-blue-50'
                            }`}
                        >
                            {copiedUnifiedLink === 'PUBLIC' ? (
                                <span className="inline-flex items-center gap-1.5">
                                    <Check className="w-4 h-4" aria-hidden="true" />Copied Public Link
                                </span>
                            ) : 'Copy Public Display Link'}
                        </button>
                        <button
                            type="button"
                            onClick={() => copyUnifiedUrl('KIOSK')}
                            className={`flex-1 px-4 py-2 rounded-lg text-sm font-semibold transition ${
                                copiedUnifiedLink === 'KIOSK'
                                    ? 'bg-green-600 text-white'
                                    : 'bg-white border border-blue-300 text-blue-700 hover:bg-blue-50'
                            }`}
                        >
                            {copiedUnifiedLink === 'KIOSK' ? (
                                <span className="inline-flex items-center gap-1.5">
                                    <Check className="w-4 h-4" aria-hidden="true" />Copied Kiosk Link
                                </span>
                            ) : 'Copy Kiosk Display Link'}
                        </button>
                    </div>
                </div>
            )}

            {/* Branches Summary */}
            {services.length > 0 && (
                <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
                    <div className="flex items-center justify-between">
                        <div className="text-sm font-semibold text-gray-700">
                            {t('providerDashboard.branchesUsed', 'Branches')}
                            <span className="ml-2 text-gray-500 font-normal">
                                {branchesUsedCount} / {branchCapLabel}
                            </span>
                        </div>
                        {branchesUsedCount > 0 && (
                            <div className="flex flex-wrap gap-1.5 justify-end">
                                {hasUnlabeledBranch && (
                                    <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-gray-50 text-gray-600 border border-gray-200">
                                        <Building2 className="w-3 h-3 inline-block -mt-0.5 mr-1" aria-hidden="true" />
                                        {t('providerDashboard.mainBranch', 'Main')}
                                    </span>
                                )}
                                {existingBranches.map(b => (
                                    <span key={b} className="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-100">
                                        <Building2 className="w-3 h-3 inline-block -mt-0.5 mr-1" aria-hidden="true" />
                                        {b}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>
                    {!isUnlimited(tier.maxBranches) && branchesUsedCount >= tier.maxBranches && (
                        <p className="text-[11px] text-amber-700 mt-2">
                            {t('providerDashboard.branchCapHit', 'You have reached your branch limit. Upgrade your plan to add more.')}
                        </p>
                    )}
                </div>
            )}

            {/* Services List */}
            <div className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
                <h3 className="text-lg font-semibold">{t('providerDashboard.servicesTitle')}</h3>
                {services.length === 0 ? (
                    <p className="text-sm text-gray-500">{t('providerDashboard.noServices')}</p>
                ) : (
                    <div className="text-sm text-gray-600 mb-2">
                        {services.length} service{services.length !== 1 ? 's' : ''} registered
                    </div>
                )}

                {services.map(service => (
                    <div key={service._id} className="border-2 border-gray-100 rounded-xl p-4">
                        {editingServiceId === service._id ? (
                            <form onSubmit={handleUpdateService} className="space-y-4">
                                <input
                                    className="w-full border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold"
                                    placeholder={t('providerDashboard.serviceName')}
                                    value={editForm.name}
                                    onChange={e => handleEditChange('name', e.target.value)}
                                    required
                                />
                                <input
                                    className="w-full border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold"
                                    placeholder={t('providerDashboard.address')}
                                    value={editForm.address}
                                    onChange={e => handleEditChange('address', e.target.value)}
                                    required
                                />
                                <div className="grid sm:grid-cols-2 gap-3">
                                    <input
                                        className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold"
                                        placeholder={t('providerDashboard.areaPlaceholder')}
                                        value={editForm.area}
                                        onChange={e => handleEditChange('area', e.target.value)}
                                    />
                                    <input
                                        className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold"
                                        placeholder={t('providerDashboard.landmarkPlaceholder')}
                                        value={editForm.landmark}
                                        onChange={e => handleEditChange('landmark', e.target.value)}
                                    />
                                </div>
                                <div>
                                    <input
                                        className="w-full border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold"
                                        placeholder={t('providerDashboard.branchPlaceholder')}
                                        value={editForm.branch}
                                        onChange={e => handleEditChange('branch', e.target.value)}
                                        list="existing-branches"
                                    />
                                    <p className="text-[11px] text-gray-500 mt-1">{t('providerDashboard.branchHelper')}</p>
                                </div>
                                <input
                                    className="w-full border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold"
                                    placeholder={t('providerDashboard.mapUrlPlaceholder')}
                                    value={editForm.mapUrl}
                                    onChange={e => handleEditChange('mapUrl', e.target.value)}
                                />
                                <div className="grid sm:grid-cols-2 gap-4">
                                    <input
                                        type="number"
                                        min="1"
                                        className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold"
                                        placeholder={t('providerDashboard.deskCount')}
                                        value={editForm.deskCount}
                                        onChange={e => handleEditChange('deskCount', e.target.value)}
                                        required
                                    />
                                    <Select
                                        value={editForm.slotInterval}
                                        onChange={(val) => handleEditChange('slotInterval', val)}
                                        options={slotIntervalOptions}
                                        placeholder={t('providerDashboard.selectSlotInterval')}
                                    />
                                </div>
                                <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 space-y-3">
                                    <label className="flex items-start gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                            checked={editForm.walkInBookingEnabled}
                                            onChange={e => handleEditChange('walkInBookingEnabled', e.target.checked)}
                                        />
                                        <span className="text-sm">
                                            <span className="font-semibold text-gray-800">{t('providerDashboard.walkInEnabledLabel')}</span>
                                            <span className="block text-xs text-gray-500">{t('providerDashboard.walkInEnabledHelp')}</span>
                                        </span>
                                    </label>
                                    {editForm.walkInBookingEnabled && (
                                        <div>
                                            <label className="block text-xs font-semibold text-gray-500 mb-1">
                                                {t('providerDashboard.walkInCapLabel')} <span className="font-normal text-gray-400">{t('providerDashboard.walkInCapHint')}</span>
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                className="w-full border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold"
                                                placeholder="20"
                                                value={editForm.maxWalkInsPerDay}
                                                onChange={e => handleEditChange('maxWalkInsPerDay', e.target.value)}
                                            />
                                        </div>
                                    )}
                                </div>
                                <div>
                                    <div className="text-xs font-semibold text-gray-500 mb-2">{t('providerDashboard.availableDays')}</div>
                                    <div className="flex flex-wrap gap-2">
                                        {dayOptions.map(day => (
                                            <button
                                                key={day.value}
                                                type="button"
                                                onClick={() => handleEditChange('availableDays', toggleDaySelection(editForm.availableDays, day.value))}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                                                    editForm.availableDays.includes(day.value)
                                                        ? 'bg-blue-600 text-white border-blue-600'
                                                        : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                                                }`}
                                            >
                                                {day.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div className="grid sm:grid-cols-2 gap-4">
                                    <EthiopianTimeInput
                                        value={editForm.startTime}
                                        onChange={val => handleEditChange('startTime', val)}
                                        label={t('providerDashboard.startTime')}
                                    />
                                    <EthiopianTimeInput
                                        value={editForm.endTime}
                                        onChange={val => handleEditChange('endTime', val)}
                                        label={t('providerDashboard.endTime')}
                                    />
                                </div>

                                {/* Break Periods */}
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <div className="text-xs font-semibold text-gray-500">{t('providerDashboard.breakPeriods')}</div>
                                        <button
                                            type="button"
                                            onClick={() => addBreakPeriod(true)}
                                            className="text-xs bg-blue-50 text-blue-600 px-3 py-1 rounded-lg font-semibold hover:bg-blue-100"
                                        >
                                            {t('providerDashboard.addBreak')}
                                        </button>
                                    </div>
                                    {editForm.breakPeriods && editForm.breakPeriods.length > 0 && (
                                        <div className="space-y-3">
                                            {editForm.breakPeriods.map((bp: BreakPeriod, index: number) => (
                                                <div key={index} className="border border-gray-200 rounded-lg p-3 space-y-2">
                                                    <div className="grid grid-cols-2 gap-2">
                                                        <select
                                                            value={bp.type}
                                                            onChange={e => updateBreakPeriod(index, 'type', e.target.value as any, true)}
                                                            className="border border-gray-200 bg-white p-2 rounded-lg text-xs font-semibold"
                                                        >
                                                            <option value="lunch">{t('providerDashboard.breakTypeLunch')}</option>
                                                            <option value="coffee">{t('providerDashboard.breakTypeCoffee')}</option>
                                                            <option value="meeting">{t('providerDashboard.breakTypeMeeting')}</option>
                                                            <option value="custom">{t('providerDashboard.breakTypeCustom')}</option>
                                                        </select>
                                                        <input
                                                            type="text"
                                                            placeholder={t('providerDashboard.breakLabel')}
                                                            value={bp.label || ''}
                                                            onChange={e => updateBreakPeriod(index, 'label', e.target.value, true)}
                                                            className="border border-gray-200 bg-white p-2 rounded-lg text-xs"
                                                        />
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-2">
                                                        <EthiopianTimeInput
                                                            value={bp.startTime}
                                                            onChange={val => updateBreakPeriod(index, 'startTime', val, true)}
                                                            label={t('providerDashboard.breakStartTime')}
                                                        />
                                                        <EthiopianTimeInput
                                                            value={bp.endTime}
                                                            onChange={val => updateBreakPeriod(index, 'endTime', val, true)}
                                                            label={t('providerDashboard.breakEndTime')}
                                                        />
                                                    </div>
                                                    <div>
                                                        <div className="text-xs text-gray-500 mb-1">{t('providerDashboard.breakApplyOn')}</div>
                                                        <div className="flex flex-wrap gap-1">
                                                            {dayOptions.map(day => (
                                                                <button
                                                                    key={day.value}
                                                                    type="button"
                                                                    onClick={() => updateBreakPeriod(index, 'daysOfWeek', toggleDaySelection(bp.daysOfWeek || [], day.value), true)}
                                                                    className={`px-2 py-1 rounded text-xs font-semibold border ${
                                                                        (bp.daysOfWeek || []).includes(day.value)
                                                                            ? 'bg-blue-600 text-white border-blue-600'
                                                                            : 'bg-white text-gray-600 border-gray-200'
                                                                    }`}
                                                                >
                                                                    {day.label.substring(0, 3)}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => removeBreakPeriod(index, true)}
                                                        className="w-full text-xs text-red-600 hover:text-red-700 font-semibold"
                                                    >
                                                        {t('providerDashboard.removeBreak')}
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="border-2 border-purple-100 rounded-xl p-4 bg-purple-50/40">
                                    <label className="flex items-start gap-3 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={editForm.requireIdVerification}
                                            onChange={e => handleEditChange('requireIdVerification', e.target.checked)}
                                            className="mt-1 h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                                        />
                                        <span>
                                            <div className="text-sm font-semibold text-gray-900">
                                                {t('providerDashboard.requireIdTitle', 'Require ID at check-in')}
                                            </div>
                                            <div className="text-xs text-gray-600 mt-0.5">
                                                {t('providerDashboard.requireIdHelp', 'Customer must present a matching ID when they arrive. Blocks bots and resale scams.')}
                                            </div>
                                        </span>
                                    </label>
                                    {editForm.requireIdVerification && (
                                        <div className="mt-3 ml-7">
                                            <div className="text-xs font-semibold text-gray-500 mb-2">
                                                {t('providerDashboard.acceptedIdsLabel', 'Accepted IDs')}
                                            </div>
                                            <div className="flex flex-wrap gap-2">
                                                {allIdTypes.map((idType: IdType) => {
                                                    const selected = editForm.acceptedIdTypes.includes(idType);
                                                    return (
                                                        <button
                                                            key={idType}
                                                            type="button"
                                                            onClick={() => handleEditChange('acceptedIdTypes', toggleAcceptedIdType(editForm.acceptedIdTypes, idType))}
                                                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                                                                selected
                                                                    ? 'bg-purple-600 text-white border-purple-600'
                                                                    : 'bg-white text-gray-600 border-gray-200 hover:border-purple-300'
                                                            }`}
                                                        >
                                                            {ID_TYPE_LABELS[idType][lang]}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="flex gap-2">
                                    <button type="submit" className="flex-1 bg-green-600 text-white px-4 py-2 rounded-lg font-semibold hover:bg-green-700">
                                        {t('providerDashboard.saveChanges')}
                                    </button>
                                    <button type="button" onClick={() => setEditingServiceId(null)} className="flex-1 bg-gray-200 text-gray-700 px-4 py-2 rounded-lg font-semibold hover:bg-gray-300">
                                        {t('common.cancel')}
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <div>
                                <div className="flex justify-between items-start mb-3">
                                    <div>
                                        <h4 className="text-lg font-bold text-gray-900">{service.name}</h4>
                                        <p className="text-sm text-gray-600">{service.address}</p>
                                        {(service.area || service.landmark) && (
                                            <p className="text-xs text-gray-700 mt-0.5">
                                                {service.area && <span className="font-semibold">{service.area}</span>}
                                                {service.area && service.landmark && <span> — </span>}
                                                {service.landmark && <span>{service.landmark}</span>}
                                            </p>
                                        )}
                                        <p className="text-xs text-gray-500">
                                            {service.subCity} • W{service.woreda}
                                            {service.mapUrl && (
                                                <> · <a href={service.mapUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline font-semibold"><MapPin className="w-3 h-3 inline-block -mt-0.5 mr-0.5" aria-hidden="true" />{t('providerDashboard.openInMaps')}</a></>
                                            )}
                                        </p>
                                        <p className="text-xs text-gray-500 mt-1">
                                            {service.deskCount} desk{service.deskCount !== 1 ? 's' : ''} • {service.slotInterval} min slots
                                            {service.walkInBookingEnabled === false
                                                ? ` • ${t('providerDashboard.walkInDisabledTag')}`
                                                : service.maxWalkInsPerDay != null && ` • ${t('providerDashboard.walkInCapTag', { cap: service.maxWalkInsPerDay })}`}
                                        </p>
                                        {service.requireIdVerification && (
                                            <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 bg-purple-50 border border-purple-200 rounded-lg text-[11px] font-semibold text-purple-700">
                                                <IdCard className="w-3.5 h-3.5" aria-hidden="true" />
                                                <span>{t('providerDashboard.requiresIdBadge', 'Requires ID')}:</span>
                                                <span>
                                                    {(service.acceptedIdTypes || []).map(idType => ID_TYPE_LABELS[idType as IdType]?.[lang]).filter(Boolean).join(' · ')}
                                                </span>
                                            </div>
                                        )}
                                        {service.breakPeriods && service.breakPeriods.length > 0 && (
                                            <div className="mt-2 text-xs text-gray-600">
                                                <div className="font-semibold">{t('providerDashboard.breakPeriodsLabel')}</div>
                                                <div className="space-y-1 mt-1">
                                                    {service.breakPeriods.map((bp, idx) => (
                                                        <div key={idx} className="flex items-center gap-2">
                                                            <span className="text-gray-400">•</span>
                                                            <span>{bp.label || bp.type}: {bp.startTime} - {bp.endTime}</span>
                                                            {bp.daysOfWeek && bp.daysOfWeek.length > 0 && (
                                                                <span className="text-gray-400 text-[10px]">
                                                                    ({bp.daysOfWeek.map(d => dayOptions.find(opt => opt.value === d)?.label.substring(0, 3)).join(', ')})
                                                                </span>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                                        service.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                                    }`}>
                                        {service.status}
                                    </span>
                                </div>
                                {service.publicSlug && (
                                    <div className="mb-3">
                                        <button
                                            type="button"
                                            onClick={() => copyDisplayUrl(service)}
                                            className={`w-full px-4 py-2 rounded-lg text-sm font-semibold transition ${
                                                copiedServiceId === service._id
                                                    ? 'bg-green-600 text-white'
                                                    : 'bg-blue-50 border border-blue-200 text-blue-700 hover:bg-blue-100'
                                            }`}
                                        >
                                            {copiedServiceId === service._id ? (
                                                <span className="inline-flex items-center gap-1.5">
                                                    <Check className="w-4 h-4" aria-hidden="true" />Link Copied!
                                                </span>
                                            ) : 'Copy Display Link'}
                                        </button>
                                    </div>
                                )}
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => openEditService(service)}
                                        className="flex-1 bg-blue-50 border border-blue-200 text-blue-700 px-3 py-2 rounded-lg text-xs font-semibold hover:bg-blue-100"
                                    >
                                        Edit
                                    </button>
                                    <button
                                        onClick={() => openConfirm('DELETE_SERVICE', { id: service._id, name: service.name })}
                                        className="flex-1 bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-xs font-semibold hover:bg-red-100"
                                    >
                                        {t('common.delete')}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                ))}

                {/* Add New Service Form */}
                <div className="border-t-2 border-gray-200 pt-4 mt-6">
                    <h4 className="text-md font-semibold mb-3">{t('providerDashboard.addNewService')}</h4>
                    <form onSubmit={handleAddService} className="space-y-4">
                        <input
                            className="w-full border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                            placeholder={t('providerDashboard.serviceName')}
                            value={addServiceForm.name}
                            onChange={e => handleAddServiceChange('name', e.target.value)}
                            required
                        />
                        <input
                            className="w-full border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                            placeholder={t('providerDashboard.address')}
                            value={addServiceForm.address}
                            onChange={e => handleAddServiceChange('address', e.target.value)}
                            required
                        />
                        <div className="grid sm:grid-cols-2 gap-3">
                            <input
                                className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                placeholder={t('providerDashboard.areaPlaceholder')}
                                value={addServiceForm.area}
                                onChange={e => handleAddServiceChange('area', e.target.value)}
                            />
                            <input
                                className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                placeholder={t('providerDashboard.landmarkPlaceholder')}
                                value={addServiceForm.landmark}
                                onChange={e => handleAddServiceChange('landmark', e.target.value)}
                            />
                        </div>
                        <div>
                            <input
                                className="w-full border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                placeholder={t('providerDashboard.branchPlaceholder')}
                                value={addServiceForm.branch}
                                onChange={e => handleAddServiceChange('branch', e.target.value)}
                                list="existing-branches"
                            />
                            <p className="text-[11px] text-gray-500 mt-1">{t('providerDashboard.branchHelper')}</p>
                        </div>
                        <input
                            className="w-full border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                            placeholder={t('providerDashboard.mapUrlPlaceholder')}
                            value={addServiceForm.mapUrl}
                            onChange={e => handleAddServiceChange('mapUrl', e.target.value)}
                        />
                        <div className="grid sm:grid-cols-2 gap-4">
                            <input
                                type="number"
                                min="1"
                                className="border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                placeholder={t('providerDashboard.deskCount')}
                                value={addServiceForm.deskCount}
                                onChange={e => handleAddServiceChange('deskCount', e.target.value)}
                                required
                            />
                            <Select
                                value={addServiceForm.slotInterval}
                                onChange={(val) => handleAddServiceChange('slotInterval', val)}
                                options={slotIntervalOptions}
                                placeholder={t('providerDashboard.selectSlotInterval')}
                            />
                        </div>
                        <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 space-y-3">
                            <label className="flex items-start gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="mt-1 h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                    checked={addServiceForm.walkInBookingEnabled}
                                    onChange={e => handleAddServiceChange('walkInBookingEnabled', e.target.checked)}
                                />
                                <span className="text-sm">
                                    <span className="font-semibold text-gray-800">{t('providerDashboard.walkInEnabledLabel')}</span>
                                    <span className="block text-xs text-gray-500">{t('providerDashboard.walkInEnabledHelp')}</span>
                                </span>
                            </label>
                            {addServiceForm.walkInBookingEnabled && (
                                <div>
                                    <label className="block text-xs font-semibold text-gray-500 mb-1">
                                        {t('providerDashboard.walkInCapLabel')} <span className="font-normal text-gray-400">{t('providerDashboard.walkInCapHint')}</span>
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        className="w-full border border-gray-200 bg-white p-3 rounded-xl text-sm font-semibold text-gray-800 shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none"
                                        placeholder="20"
                                        value={addServiceForm.maxWalkInsPerDay}
                                        onChange={e => handleAddServiceChange('maxWalkInsPerDay', e.target.value)}
                                    />
                                </div>
                            )}
                        </div>
                        <div>
                            <div className="text-xs font-semibold text-gray-500 mb-2">{t('providerDashboard.availableDays')}</div>
                            <div className="flex flex-wrap gap-2">
                                {dayOptions.map(day => (
                                    <button
                                        key={day.value}
                                        type="button"
                                        onClick={() => handleAddServiceChange('availableDays', toggleDaySelection(addServiceForm.availableDays, day.value))}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                                            addServiceForm.availableDays.includes(day.value)
                                                ? 'bg-blue-600 text-white border-blue-600'
                                                : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                                        }`}
                                    >
                                        {day.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="grid sm:grid-cols-2 gap-4">
                            <EthiopianTimeInput
                                value={addServiceForm.startTime}
                                onChange={val => handleAddServiceChange('startTime', val)}
                                label={t('providerDashboard.startTime')}
                            />
                            <EthiopianTimeInput
                                value={addServiceForm.endTime}
                                onChange={val => handleAddServiceChange('endTime', val)}
                                label={t('providerDashboard.endTime')}
                            />
                        </div>

                        {/* Break Periods */}
                        <div>
                            <div className="flex items-center justify-between mb-2">
                                <div className="text-xs font-semibold text-gray-500">{t('providerDashboard.breakPeriods')}</div>
                                <button
                                    type="button"
                                    onClick={() => addBreakPeriod(false)}
                                    className="text-xs bg-blue-50 text-blue-600 px-3 py-1 rounded-lg font-semibold hover:bg-blue-100"
                                >
                                    {t('providerDashboard.addBreak')}
                                </button>
                            </div>
                            {addServiceForm.breakPeriods && addServiceForm.breakPeriods.length > 0 && (
                                <div className="space-y-3">
                                    {addServiceForm.breakPeriods.map((bp: BreakPeriod, index: number) => (
                                        <div key={index} className="border border-gray-200 rounded-lg p-3 space-y-2">
                                            <div className="grid grid-cols-2 gap-2">
                                                <select
                                                    value={bp.type}
                                                    onChange={e => updateBreakPeriod(index, 'type', e.target.value as any, false)}
                                                    className="border border-gray-200 bg-white p-2 rounded-lg text-xs font-semibold"
                                                >
                                                    <option value="lunch">{t('providerDashboard.breakTypeLunch')}</option>
                                                    <option value="coffee">{t('providerDashboard.breakTypeCoffee')}</option>
                                                    <option value="meeting">{t('providerDashboard.breakTypeMeeting')}</option>
                                                    <option value="custom">{t('providerDashboard.breakTypeCustom')}</option>
                                                </select>
                                                <input
                                                    type="text"
                                                    placeholder={t('providerDashboard.breakLabel')}
                                                    value={bp.label || ''}
                                                    onChange={e => updateBreakPeriod(index, 'label', e.target.value, false)}
                                                    className="border border-gray-200 bg-white p-2 rounded-lg text-xs"
                                                />
                                            </div>
                                            <div className="grid grid-cols-2 gap-2">
                                                <EthiopianTimeInput
                                                    value={bp.startTime}
                                                    onChange={val => updateBreakPeriod(index, 'startTime', val, false)}
                                                    label={t('providerDashboard.breakStartTime')}
                                                />
                                                <EthiopianTimeInput
                                                    value={bp.endTime}
                                                    onChange={val => updateBreakPeriod(index, 'endTime', val, false)}
                                                    label={t('providerDashboard.breakEndTime')}
                                                />
                                            </div>
                                            <div>
                                                <div className="text-xs text-gray-500 mb-1">{t('providerDashboard.breakApplyOn')}</div>
                                                <div className="flex flex-wrap gap-1">
                                                    {dayOptions.map(day => (
                                                        <button
                                                            key={day.value}
                                                            type="button"
                                                            onClick={() => updateBreakPeriod(index, 'daysOfWeek', toggleDaySelection(bp.daysOfWeek || [], day.value), false)}
                                                            className={`px-2 py-1 rounded text-xs font-semibold border ${
                                                                (bp.daysOfWeek || []).includes(day.value)
                                                                    ? 'bg-blue-600 text-white border-blue-600'
                                                                    : 'bg-white text-gray-600 border-gray-200'
                                                            }`}
                                                        >
                                                            {day.label.substring(0, 3)}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => removeBreakPeriod(index, false)}
                                                className="w-full text-xs text-red-600 hover:text-red-700 font-semibold"
                                            >
                                                {t('providerDashboard.removeBreak')}
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="border-2 border-purple-100 rounded-xl p-4 bg-purple-50/40">
                            <label className="flex items-start gap-3 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={addServiceForm.requireIdVerification}
                                    onChange={e => handleAddServiceChange('requireIdVerification', e.target.checked)}
                                    className="mt-1 h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                                />
                                <span>
                                    <div className="text-sm font-semibold text-gray-900">
                                        {t('providerDashboard.requireIdTitle', 'Require ID at check-in')}
                                    </div>
                                    <div className="text-xs text-gray-600 mt-0.5">
                                        {t('providerDashboard.requireIdHelp', 'Customer must present a matching ID when they arrive. Blocks bots and resale scams.')}
                                    </div>
                                </span>
                            </label>
                            {addServiceForm.requireIdVerification && (
                                <div className="mt-3 ml-7">
                                    <div className="text-xs font-semibold text-gray-500 mb-2">
                                        {t('providerDashboard.acceptedIdsLabel', 'Accepted IDs')}
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {allIdTypes.map((idType: IdType) => {
                                            const selected = addServiceForm.acceptedIdTypes.includes(idType);
                                            return (
                                                <button
                                                    key={idType}
                                                    type="button"
                                                    onClick={() => handleAddServiceChange('acceptedIdTypes', toggleAcceptedIdType(addServiceForm.acceptedIdTypes, idType))}
                                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                                                        selected
                                                            ? 'bg-purple-600 text-white border-purple-600'
                                                            : 'bg-white text-gray-600 border-gray-200 hover:border-purple-300'
                                                    }`}
                                                >
                                                    {ID_TYPE_LABELS[idType][lang]}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>

                        <button type="submit" className="w-full bg-blue-600 text-white px-4 py-3 rounded-xl font-bold hover:bg-blue-700 transition">
                            {t('providerDashboard.addService')}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
});

export default ProviderServices;