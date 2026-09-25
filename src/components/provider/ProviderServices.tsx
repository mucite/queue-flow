import { memo, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, Check, IdCard, MapPin, Plus } from 'lucide-react';
import ServiceFormFields from './ServiceFormFields';
import EmbedWidgetPanel from './EmbedWidgetPanel';
import { useProviderDashboard, ID_TYPE_LABELS, type IdType } from '../../contexts/providerDashboardShared';
import axiosInstance from '../../api/axios';
import { TIERS, isUnlimited, type TierKey } from '../../config/pricing';

const ProviderServices = memo(function ProviderServices() {
    const { t, i18n } = useTranslation();
    const lang = (i18n.language?.startsWith('am') ? 'am' : 'en') as 'am' | 'en';
    const {
        services,
        editingServiceId,
        serviceError,
        serviceSuccess,
        copiedServiceId,
        copiedUnifiedLink,
        handleAddService,
        openEditService,
        handleUpdateService,
        copyDisplayUrl,
        setServiceEmbedOrigins,
        copyUnifiedUrl,
        openConfirm,
        unifiedDisplayUrl,
        setEditingServiceId,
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


    // The add form opens on demand and closes itself once the new service
    // appears in the list (the count moves past the one it was opened at)
    const [addOpenAt, setAddOpenAt] = useState<number | null>(null);
    const addFormOpen = services.length === 0 || addOpenAt === services.length;

    const statusBadge = (status?: string) =>
        status === 'ACTIVE' ? { cls: 'bg-emerald-50 text-emerald-700', label: t('providerDashboard.serviceActive', 'Active') }
        : status === 'PENDING' ? { cls: 'bg-amber-50 text-amber-800', label: t('providerDashboard.servicePending', 'Awaiting approval') }
        : { cls: 'bg-gray-100 text-gray-600', label: t('providerDashboard.serviceDeclined', 'Declined') };

    return (
        <div className="space-y-4">
            {existingBranches.length > 0 && (
                <datalist id="existing-branches">
                    {existingBranches.map(b => <option key={b} value={b} />)}
                </datalist>
            )}
            {serviceError && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm font-medium">{serviceError}</div>
            )}
            {serviceSuccess && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-3 rounded-xl text-sm font-medium">{serviceSuccess}</div>
            )}

            <div className="bg-white border border-gray-100 rounded-2xl p-4 sm:p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between gap-3">
                    <h3 className="text-lg font-bold text-gray-900">
                        {t('providerDashboard.servicesTitle')}
                        {services.length > 0 && <span className="ml-2 text-sm font-semibold text-gray-400">{services.length}</span>}
                    </h3>
                    {services.length > 0 && !addFormOpen && (
                        <button
                            type="button"
                            onClick={() => setAddOpenAt(services.length)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700"
                        >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                            {t('providerDashboard.addService')}
                        </button>
                    )}
                </div>

                {services.map(service => {
                    const badge = statusBadge(service.status);
                    const address = [service.buildingName, service.address, service.area, service.landmark, service.woreda && `${t('profile.woreda')} ${service.woreda}`, service.subCity]
                        .filter(Boolean).join(', ');
                    return (
                    <div key={service._id} className="border border-gray-100 rounded-xl p-4">
                        {editingServiceId === service._id ? (
                            <form onSubmit={handleUpdateService} className="space-y-4">
                                <ServiceFormFields mode="edit" />
                                <div className="flex gap-2">
                                    <button type="submit" className="flex-1 bg-blue-600 text-white px-4 py-2.5 rounded-xl font-bold hover:bg-blue-700">
                                        {t('providerDashboard.saveChanges')}
                                    </button>
                                    <button type="button" onClick={() => setEditingServiceId(null)} className="px-4 py-2.5 rounded-xl font-semibold text-gray-600 hover:bg-gray-100">
                                        {t('common.cancel')}
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <div>
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <h4 className="font-bold text-gray-900">
                                            {service.name}
                                            {service.branch && <span className="ml-2 text-xs font-semibold text-blue-700"><Building2 className="w-3 h-3 inline-block -mt-0.5 mr-0.5" aria-hidden="true" />{service.branch}</span>}
                                        </h4>
                                        {address && <p className="text-sm text-gray-500 mt-0.5">{address}</p>}
                                        <p className="text-xs text-gray-500 mt-1">
                                            {service.deskCount || 1} {t('providerDashboard.desks')} · {service.slotInterval || 30} {t('providerDashboard.minutes')}
                                            {service.walkInBookingEnabled === false
                                                ? ` · ${t('providerDashboard.walkInDisabledTag')}`
                                                : service.maxWalkInsPerDay != null && ` · ${t('providerDashboard.walkInCapTag', { cap: service.maxWalkInsPerDay })}`}
                                            {service.breakPeriods && service.breakPeriods.length > 0 && (
                                                ` · ${t('providerDashboard.breakPeriodsLabel')}: ${service.breakPeriods.map(bp => `${bp.startTime}–${bp.endTime}${bp.daysOfWeek?.length ? ` (${bp.daysOfWeek.map(d => dayOptions.find(opt => opt.value === d)?.label.substring(0, 3)).join(', ')})` : ''}`).join(', ')}`
                                            )}
                                        </p>
                                        {service.requireIdVerification && (
                                            <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-0.5 bg-purple-50 rounded-md text-[11px] font-semibold text-purple-700">
                                                <IdCard className="w-3.5 h-3.5" aria-hidden="true" />
                                                {t('providerDashboard.requiresIdBadge', 'Requires ID')}: {(service.acceptedIdTypes || []).map(idType => ID_TYPE_LABELS[idType as IdType]?.[lang]).filter(Boolean).join(' · ')}
                                            </div>
                                        )}
                                    </div>
                                    <span className={`shrink-0 px-2.5 py-0.5 rounded-full text-xs font-bold ${badge.cls}`}>{badge.label}</span>
                                </div>

                                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                                    <button onClick={() => openEditService(service)} className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm font-semibold text-gray-800 hover:bg-gray-50">
                                        {t('common.edit', 'Edit')}
                                    </button>
                                    {service.publicSlug && (
                                        <button type="button" onClick={() => copyDisplayUrl(service)} className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-800">
                                            {copiedServiceId === service._id
                                                ? <><Check className="w-4 h-4" aria-hidden="true" />{t('providerDashboard.linkCopied', 'Link copied')}</>
                                                : t('providerDashboard.copyDisplayLink', 'Copy display link')}
                                        </button>
                                    )}
                                    {service.mapUrl && (
                                        <a href={service.mapUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:text-blue-800">
                                            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />{t('providerDashboard.openInMaps')}
                                        </a>
                                    )}
                                    <button
                                        onClick={() => openConfirm('DELETE_SERVICE', { id: service._id, name: service.name })}
                                        className="ml-auto text-sm font-semibold text-gray-400 hover:text-red-600"
                                    >
                                        {t('common.delete')}
                                    </button>
                                </div>
                                {service.publicSlug && service.status !== 'ACTIVE' && (
                                    <p className="mt-3 text-xs text-gray-500">
                                        {t('embed.afterApproval', 'The website box and booking link become available once this service is approved.')}
                                    </p>
                                )}
                                {service.publicSlug && service.status === 'ACTIVE' && (
                                    <EmbedWidgetPanel
                                        serviceId={service._id}
                                        publicSlug={service.publicSlug}
                                        allowedOrigins={service.embedAllowedOrigins ?? []}
                                        onSaved={origins => setServiceEmbedOrigins(service._id, origins)}
                                    />
                                )}
                            </div>
                        )}
                    </div>
                    );
                })}

                {addFormOpen && (
                    <div className={services.length > 0 ? 'border-t border-gray-100 pt-4' : ''}>
                        <div className="flex items-center justify-between mb-3">
                            <h4 className="font-bold text-gray-900">{t('providerDashboard.addNewService')}</h4>
                            {services.length > 0 && (
                                <button type="button" onClick={() => setAddOpenAt(null)} className="text-sm font-semibold text-gray-500 hover:text-gray-800">
                                    {t('common.cancel')}
                                </button>
                            )}
                        </div>
                        <form onSubmit={handleAddService} className="space-y-4">
                            <ServiceFormFields mode="add" />
                            <button type="submit" className="w-full bg-blue-600 text-white px-4 py-3 rounded-xl font-bold hover:bg-blue-700 transition">
                                {t('providerDashboard.addService')}
                            </button>
                        </form>
                    </div>
                )}

                {services.length > 0 && (
                    <div className="border-t border-gray-100 pt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                        <span className="text-gray-500">
                            {t('providerDashboard.branchesUsed', 'Branches')}: {branchesUsedCount} / {branchCapLabel}
                        </span>
                        {services.length > 1 && unifiedDisplayUrl && (
                            <>
                                <button type="button" onClick={() => copyUnifiedUrl('PUBLIC')} className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-800">
                                    {copiedUnifiedLink === 'PUBLIC' && <Check className="w-4 h-4" aria-hidden="true" />}
                                    {copiedUnifiedLink === 'PUBLIC' ? t('providerDashboard.linkCopied', 'Link copied') : t('providerDashboard.copyAllDisplayLink', 'Display link for all services')}
                                </button>
                                <button type="button" onClick={() => copyUnifiedUrl('KIOSK')} className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-800">
                                    {copiedUnifiedLink === 'KIOSK' && <Check className="w-4 h-4" aria-hidden="true" />}
                                    {copiedUnifiedLink === 'KIOSK' ? t('providerDashboard.linkCopied', 'Link copied') : t('providerDashboard.copyKioskLink', 'Kiosk link')}
                                </button>
                            </>
                        )}
                    </div>
                )}
                {!isUnlimited(tier.maxBranches) && branchesUsedCount >= tier.maxBranches && (
                    <p className="text-xs text-amber-700">
                        {t('providerDashboard.branchCapHit', 'You have reached your branch limit. Upgrade your plan to add more.')}
                    </p>
                )}
            </div>
        </div>
    );
});

export default ProviderServices;