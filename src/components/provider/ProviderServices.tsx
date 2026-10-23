import { memo, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, IdCard, MapPin, Plus } from 'lucide-react';
import ServiceFormFields from './ServiceFormFields';
import ShareQueuePanel from './ShareQueuePanel';
import Modal from '../ui/Modal';
import { useProviderDashboard, ID_TYPE_LABELS, type IdType } from '../../contexts/providerDashboardShared';
import axiosInstance from '../../api/axios';
import { TIERS, isUnlimited, type TierKey } from '../../config/pricing';
import { placeWord } from '../../data/categories';

const ProviderServices = memo(function ProviderServices() {
    const { t, i18n } = useTranslation();
    const lang = (i18n.language?.startsWith('am') ? 'am' : 'en') as 'am' | 'en';
    const {
        services,
        editingServiceId,
        serviceError,
        serviceSuccess,
        handleAddService,
        openEditService,
        handleUpdateService,
        openConfirm,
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
    const addFormOpen = addOpenAt === services.length;

    const statusBadge = (status?: string) =>
        status === 'ACTIVE' ? { cls: 'bg-green-50 text-green-700', label: t('providerDashboard.serviceActive', 'Active') }
        : status === 'PENDING' ? { cls: 'bg-amber-50 text-amber-800', label: t('providerDashboard.servicePending', 'Awaiting approval') }
        : { cls: 'bg-subtle text-muted', label: t('providerDashboard.serviceDeclined', 'Declined') };

    return (
        <div className="space-y-4">
            {existingBranches.length > 0 && (
                <datalist id="existing-branches">
                    {existingBranches.map(b => <option key={b} value={b} />)}
                </datalist>
            )}
            {serviceError && (
                <div className="rounded-lg border px-4 py-3 text-sm bg-red-50 border-red-200 text-red-800">{serviceError}</div>
            )}
            {serviceSuccess && (
                <div className="rounded-lg border px-4 py-3 text-sm bg-green-50 border-green-200 text-green-800">{serviceSuccess}</div>
            )}

            {services.length > 0 && (
                <ShareQueuePanel services={services} />
            )}

            <div className="bg-white border border-line rounded-lg p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                    <h3 className="text-lg font-semibold text-ink">
                        {t('providerDashboard.servicesTitle')}
                        {services.length > 0 && <span className="ml-2 text-sm font-medium text-muted tabular-nums">{services.length}</span>}
                    </h3>
                    {services.length > 0 && (
                        <button
                            type="button"
                            onClick={() => setAddOpenAt(services.length)}
                            className="inline-flex items-center justify-center gap-2 rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-5 py-2.5 transition-colors"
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
                    <div key={service._id} className="border border-line rounded-lg p-4">
                            <div>
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                        <h4 className="font-semibold text-ink">
                                            {service.name}
                                            {service.branch && <span className="ml-2 text-xs font-medium text-brand"><Building2 className="w-3 h-3 inline-block -mt-0.5 mr-0.5" aria-hidden="true" />{service.branch}</span>}
                                        </h4>
                                        {address && <p className="text-sm text-muted mt-0.5">{address}</p>}
                                        <p className="text-xs text-muted mt-1">
                                            {service.deskCount || 1} {placeWord(service.category, lang, true)} · {service.slotInterval || 30} {t('providerDashboard.minutes')}
                                            {service.walkInBookingEnabled === false
                                                ? ` · ${t('providerDashboard.walkInDisabledTag')}`
                                                : service.maxWalkInsPerDay != null && ` · ${t('providerDashboard.walkInCapTag', { cap: service.maxWalkInsPerDay })}`}
                                            {service.breakPeriods && service.breakPeriods.length > 0 && (
                                                ` · ${t('providerDashboard.breakPeriodsLabel')}: ${service.breakPeriods.map(bp => `${bp.startTime}–${bp.endTime}${bp.daysOfWeek?.length ? ` (${bp.daysOfWeek.map(d => dayOptions.find(opt => opt.value === d)?.label.substring(0, 3)).join(', ')})` : ''}`).join(', ')}`
                                            )}
                                        </p>
                                        {service.requireIdVerification && (
                                            <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-emerald-50 rounded-full text-xs font-medium text-emerald-700">
                                                <IdCard className="w-3.5 h-3.5" aria-hidden="true" />
                                                {t('providerDashboard.requiresIdBadge', 'Requires ID')}: {(service.acceptedIdTypes || []).map(idType => ID_TYPE_LABELS[idType as IdType]?.[lang]).filter(Boolean).join(' · ')}
                                            </div>
                                        )}
                                    </div>
                                    <span className={`shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${badge.cls}`}>{badge.label}</span>
                                </div>

                                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                                    <button onClick={() => openEditService(service)} className="inline-flex items-center justify-center rounded-full border border-line bg-white hover:bg-subtle text-ink text-sm font-semibold px-4 py-1.5 transition-colors">
                                        {t('common.edit', 'Edit')}
                                    </button>
                                    {service.mapUrl && (
                                        <a href={service.mapUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-brand hover:text-brand-dark">
                                            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />{t('providerDashboard.openInMaps')}
                                        </a>
                                    )}
                                    <button
                                        onClick={() => openConfirm('DELETE_SERVICE', { id: service._id, name: service.name })}
                                        className="ml-auto text-sm font-medium text-muted hover:text-red-700 transition-colors"
                                    >
                                        {t('common.delete')}
                                    </button>
                                </div>
                            </div>
                    </div>
                    );
                })}

                {services.length === 0 && (
                    <div className="text-center py-8">
                        <p className="text-sm text-muted mb-4">{t('providerDashboard.noServices')}</p>
                        <button
                            type="button"
                            onClick={() => setAddOpenAt(0)}
                            className="inline-flex items-center justify-center gap-2 rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-5 py-2.5 transition-colors"
                        >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                            {t('providerDashboard.addFirstService')}
                        </button>
                    </div>
                )}

                {services.length > 0 && (
                    <div className="border-t border-line pt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                        <span className="text-muted">
                            {t('providerDashboard.branchesUsed', 'Branches')}: {branchesUsedCount} / {branchCapLabel}
                        </span>
                    </div>
                )}
                {!isUnlimited(tier.maxBranches) && branchesUsedCount >= tier.maxBranches && (
                    <p className="text-sm text-amber-800">
                        {t('providerDashboard.branchCapHit', 'You have reached your branch limit. Upgrade your plan to add more.')}
                    </p>
                )}
            </div>
            {/* Adding and editing open in a pop-up instead of pushing the list
                down. The add pop-up closes itself once the new service is listed. */}
            <Modal
                open={addFormOpen}
                size="lg"
                title={t('providerDashboard.addNewService')}
                hideActions
                onClose={() => setAddOpenAt(null)}
            >
                <form onSubmit={handleAddService} className="space-y-4">
                    {serviceError && (
                        <div className="rounded-lg border px-4 py-3 text-sm bg-red-50 border-red-200 text-red-800">{serviceError}</div>
                    )}
                    <ServiceFormFields mode="add" />
                    <div className="sticky bottom-0 -mx-6 px-6 py-3 bg-white border-t border-line flex gap-2">
                        <button type="submit" className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-5 py-3 transition-colors">
                            {t('providerDashboard.addService')}
                        </button>
                        <button type="button" onClick={() => setAddOpenAt(null)} className="inline-flex items-center justify-center rounded-full border border-line bg-white hover:bg-subtle text-ink text-sm font-semibold px-5 py-3 transition-colors">
                            {t('common.cancel')}
                        </button>
                    </div>
                </form>
            </Modal>

            <Modal
                open={!!editingServiceId}
                size="lg"
                title={t('providerDashboard.editService', 'Edit service')}
                hideActions
                onClose={() => setEditingServiceId(null)}
            >
                <form onSubmit={handleUpdateService} className="space-y-4">
                    {serviceError && (
                        <div className="rounded-lg border px-4 py-3 text-sm bg-red-50 border-red-200 text-red-800">{serviceError}</div>
                    )}
                    <ServiceFormFields mode="edit" />
                    <div className="sticky bottom-0 -mx-6 px-6 py-3 bg-white border-t border-line flex gap-2">
                        <button type="submit" className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-brand hover:bg-brand-dark text-white text-sm font-semibold px-5 py-3 transition-colors">
                            {t('providerDashboard.saveChanges')}
                        </button>
                        <button type="button" onClick={() => setEditingServiceId(null)} className="inline-flex items-center justify-center rounded-full border border-line bg-white hover:bg-subtle text-ink text-sm font-semibold px-5 py-3 transition-colors">
                            {t('common.cancel')}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
});

export default ProviderServices;