import { useTranslation } from 'react-i18next';
import EthiopianTimeInput from '../ui/EthiopianTimeInput';
import Select from '../ui/Select';
import { Field, FieldShell } from '../ui/Field';
import { useProviderDashboard, ID_TYPE_LABELS, type IdType } from '../../contexts/providerDashboardShared';
import { placeWord } from '../../data/categories';

/*
 * The fields of a service, written once.
 *
 * This form existed twice in ProviderServices — once to add a service, once to
 * edit one — as two 250-line copies that differed only in which state they read
 * and a boolean passed to the break-period helpers. Every change had to be made
 * in both, and the two had already drifted: the add copy had focus rings and a
 * shadow the edit copy lacked, so the same form looked different depending on
 * how you got to it.
 *
 * `mode` picks the state; everything else is shared. The surrounding <form> and
 * its submit buttons stay with the caller, since those genuinely differ.
 */

interface BreakPeriod {
    startTime: string;
    endTime: string;
    type: 'lunch' | 'coffee' | 'meeting' | 'custom';
    label?: string;
    daysOfWeek?: number[];
}

export default function ServiceFormFields({ mode }: { mode: 'add' | 'edit' }) {
    const { t, i18n } = useTranslation();
    const lang = (i18n.language?.startsWith('am') ? 'am' : 'en') as 'am' | 'en';
    const isEdit = mode === 'edit';

    const {
        services,
        addServiceForm,
        editForm,
        handleAddServiceChange,
        handleEditChange,
        toggleDaySelection,
        toggleAcceptedIdType,
        allIdTypes,
        addBreakPeriod,
        removeBreakPeriod,
        updateBreakPeriod,
    } = useProviderDashboard();

    const form = isEdit ? editForm : addServiceForm;
    const onChange = isEdit ? handleEditChange : handleAddServiceChange;
    const sector = services.find(sv => sv.category)?.category;
    const deskCount = Math.min(50, Math.max(1, Number(form.deskCount) || 1));

    const dayOptions = [
        { value: 1, label: t('providerDashboard.monday') },
        { value: 2, label: t('providerDashboard.tuesday') },
        { value: 3, label: t('providerDashboard.wednesday') },
        { value: 4, label: t('providerDashboard.thursday') },
        { value: 5, label: t('providerDashboard.friday') },
        { value: 6, label: t('providerDashboard.saturday') },
        { value: 0, label: t('providerDashboard.sunday') },
    ];

    const slotIntervalOptions = ['15', '20', '30', '45', '60'].map(v => ({
        value: v,
        label: t('providerDashboard.minutesOption', { count: Number(v), defaultValue: `${v} minutes` }),
    }));

    const existingBranches = Array.from(
        new Set(services.map(s => (s.branch || '').trim()).filter(Boolean))
    ).sort();

    // Day chips, break-day chips and ID chips are all "toggle one of a small
    // set". One helper keeps them looking and behaving the same.
    const chip = (selected: boolean, accent: 'blue' | 'purple' = 'blue') =>
        `min-h-[38px] px-3 rounded-lg text-xs font-medium border transition ${
            selected
                ? accent === 'purple'
                    ? 'bg-purple-600 text-white border-purple-600'
                    : 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
        }`;

    return (
        <>
            <Field
                label={t('providerDashboard.serviceName')}
                value={form.name}
                onChange={e => onChange('name', e.target.value)}
                required
            />
            <Field
                label={t('providerDashboard.address')}
                value={form.address}
                onChange={e => onChange('address', e.target.value)}
                required
            />
            <div className="grid sm:grid-cols-2 gap-3">
                <Field
                    label={t('providerDashboard.areaLabel', 'Area')}
                    optional
                    placeholder={t('providerDashboard.areaPlaceholder')}
                    value={form.area}
                    onChange={e => onChange('area', e.target.value)}
                />
                <Field
                    label={t('providerDashboard.landmarkLabel', 'Landmark')}
                    optional
                    placeholder={t('providerDashboard.landmarkPlaceholder')}
                    value={form.landmark}
                    onChange={e => onChange('landmark', e.target.value)}
                />
            </div>
            <Field
                label={t('providerDashboard.branchLabel', 'Branch')}
                optional
                hint={t('providerDashboard.branchHelper')}
                placeholder={t('providerDashboard.branchPlaceholder')}
                value={form.branch}
                onChange={e => onChange('branch', e.target.value)}
                list={existingBranches.length > 0 ? 'existing-branches' : undefined}
            />
            <Field
                label={t('providerDashboard.mapUrlLabel', 'Map link')}
                optional
                type="url"
                inputMode="url"
                placeholder={t('providerDashboard.mapUrlPlaceholder')}
                value={form.mapUrl}
                onChange={e => onChange('mapUrl', e.target.value)}
            />
            <div className="grid sm:grid-cols-2 gap-4">
                <Field
                    label={t('providerDashboard.placeCount', { places: placeWord(services.find(sv => sv.category)?.category, lang, true) })}
                    type="number"
                    min="1"
                    inputMode="numeric"
                    value={form.deskCount}
                    onChange={e => onChange('deskCount', e.target.value)}
                    required
                />
                <FieldShell label={t('providerDashboard.slotIntervalLabel', 'Minutes per appointment')}>
                    <Select
                        value={form.slotInterval}
                        onChange={val => onChange('slotInterval', val)}
                        options={slotIntervalOptions}
                        placeholder={t('providerDashboard.selectSlotInterval')}
                    />
                </FieldShell>
            </div>

            {/* Own names for the rooms or chairs, when there are several: a
                clinic's receptionist sends patients to "Room 204", not "Room 2".
                A short label only; blank ones show their number. */}
            {deskCount > 1 && (
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
                    <p className="text-sm font-medium text-gray-800">
                        {t('providerDashboard.placeNames', { places: placeWord(sector, lang, true) })}
                    </p>
                    <p className="text-xs text-gray-500 mb-3">{t('providerDashboard.placeNamesHint')}</p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {Array.from({ length: deskCount }, (_, i) => (
                            <label key={i} className="flex items-center gap-2">
                                <span className="text-sm text-gray-500 w-6 text-right tabular-nums">{i + 1}</span>
                                <input
                                    type="text"
                                    maxLength={8}
                                    value={form.deskLabels[i] ?? ''}
                                    placeholder={String(i + 1)}
                                    aria-label={`${placeWord(sector, lang)} ${i + 1}`}
                                    onChange={e => {
                                        const next = Array.from({ length: deskCount }, (_, j) => form.deskLabels[j] ?? '');
                                        next[i] = e.target.value;
                                        onChange('deskLabels', next);
                                    }}
                                    className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-base sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                                />
                            </label>
                        ))}
                    </div>
                </div>
            )}

            {/* Walk-ins and online booking */}
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 space-y-3">
                <label className="flex items-start gap-2 cursor-pointer">
                    <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 rounded-sm border-gray-300 text-blue-600 focus:ring-blue-500"
                        checked={form.onlineBookingEnabled}
                        onChange={e => onChange('onlineBookingEnabled', e.target.checked)}
                    />
                    <span className="text-sm">
                        <span className="font-medium text-gray-800">{t('providerDashboard.onlineBookingLabel', 'Patients can book this service online')}</span>
                        <span className="block text-xs text-gray-500">{t('providerDashboard.onlineBookingHelp', 'Turn off for a doctor, lab or pharmacy that patients reach through the card room: staff send them on, keeping their number.')}</span>
                    </span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer">
                    <input
                        type="checkbox"
                        className="mt-1 h-4 w-4 rounded-sm border-gray-300 text-blue-600 focus:ring-blue-500"
                        checked={form.walkInBookingEnabled}
                        onChange={e => onChange('walkInBookingEnabled', e.target.checked)}
                    />
                    <span className="text-sm">
                        <span className="font-medium text-gray-800">{t('providerDashboard.walkInEnabledLabel')}</span>
                        <span className="block text-xs text-gray-500">{t('providerDashboard.walkInEnabledHelp')}</span>
                    </span>
                </label>
                {form.walkInBookingEnabled && (
                    <Field
                        label={t('providerDashboard.walkInCapLabel')}
                        hint={t('providerDashboard.walkInCapHint')}
                        type="number"
                        min="0"
                        inputMode="numeric"
                        placeholder="20"
                        value={form.maxWalkInsPerDay}
                        onChange={e => onChange('maxWalkInsPerDay', e.target.value)}
                    />
                )}
                <Field
                    label={t('providerDashboard.onlineCapLabel', 'Online bookings per day (max)')}
                    hint={t('providerDashboard.onlineCapHint', 'Leave empty for no limit. The rest of the day stays free for walk-ins.')}
                    type="number"
                    min="0"
                    inputMode="numeric"
                    placeholder="—"
                    value={form.maxOnlinePerDay}
                    onChange={e => onChange('maxOnlinePerDay', e.target.value)}
                />
            </div>

            {/* Opening days */}
            <FieldShell label={t('providerDashboard.availableDays')}>
                <div className="flex flex-wrap gap-2">
                    {dayOptions.map(day => (
                        <button
                            key={day.value}
                            type="button"
                            aria-pressed={form.availableDays.includes(day.value)}
                            onClick={() => onChange('availableDays', toggleDaySelection(form.availableDays, day.value))}
                            className={chip(form.availableDays.includes(day.value))}
                        >
                            {day.label}
                        </button>
                    ))}
                </div>
            </FieldShell>

            <div className="grid sm:grid-cols-2 gap-4">
                <EthiopianTimeInput
                    value={form.startTime}
                    onChange={val => onChange('startTime', val)}
                    label={t('providerDashboard.startTime')}
                />
                <EthiopianTimeInput
                    value={form.endTime}
                    onChange={val => onChange('endTime', val)}
                    label={t('providerDashboard.endTime')}
                />
            </div>

            {/* Break periods */}
            <div>
                <div className="flex items-center justify-between mb-2">
                    <div className="text-sm font-medium text-gray-700">{t('providerDashboard.breakPeriods')}</div>
                    <button
                        type="button"
                        onClick={() => addBreakPeriod(isEdit)}
                        className="text-xs bg-blue-50 text-blue-700 px-3 py-1.5 rounded-lg font-medium hover:bg-blue-100"
                    >
                        {t('providerDashboard.addBreak')}
                    </button>
                </div>
                {form.breakPeriods && form.breakPeriods.length > 0 && (
                    <div className="space-y-3">
                        {form.breakPeriods.map((bp: BreakPeriod, index: number) => (
                            <div key={index} className="border border-gray-200 rounded-lg p-3 space-y-2">
                                <div className="grid grid-cols-2 gap-2">
                                    <FieldShell label={t('providerDashboard.breakTypeLabel', 'Type')}>
                                        <Select
                                            value={bp.type}
                                            onChange={val => updateBreakPeriod(index, 'type', val, isEdit)}
                                            options={[
                                                { value: 'lunch', label: t('providerDashboard.breakTypeLunch') },
                                                { value: 'coffee', label: t('providerDashboard.breakTypeCoffee') },
                                                { value: 'meeting', label: t('providerDashboard.breakTypeMeeting') },
                                                { value: 'custom', label: t('providerDashboard.breakTypeCustom') },
                                            ]}
                                        />
                                    </FieldShell>
                                    <Field
                                        label={t('providerDashboard.breakLabel')}
                                        optional
                                        value={bp.label || ''}
                                        onChange={e => updateBreakPeriod(index, 'label', e.target.value, isEdit)}
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <EthiopianTimeInput
                                        value={bp.startTime}
                                        onChange={val => updateBreakPeriod(index, 'startTime', val, isEdit)}
                                        label={t('providerDashboard.breakStartTime')}
                                    />
                                    <EthiopianTimeInput
                                        value={bp.endTime}
                                        onChange={val => updateBreakPeriod(index, 'endTime', val, isEdit)}
                                        label={t('providerDashboard.breakEndTime')}
                                    />
                                </div>
                                <FieldShell label={t('providerDashboard.breakApplyOn')}>
                                    <div className="flex flex-wrap gap-1">
                                        {dayOptions.map(day => (
                                            <button
                                                key={day.value}
                                                type="button"
                                                aria-pressed={(bp.daysOfWeek || []).includes(day.value)}
                                                onClick={() => updateBreakPeriod(index, 'daysOfWeek', toggleDaySelection(bp.daysOfWeek || [], day.value), isEdit)}
                                                className={chip((bp.daysOfWeek || []).includes(day.value))}
                                            >
                                                {day.label.substring(0, 3)}
                                            </button>
                                        ))}
                                    </div>
                                </FieldShell>
                                <button
                                    type="button"
                                    onClick={() => removeBreakPeriod(index, isEdit)}
                                    className="w-full text-xs text-red-600 hover:text-red-700 font-medium py-1.5"
                                >
                                    {t('providerDashboard.removeBreak')}
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* ID at check-in */}
            <div className="border border-purple-200 rounded-xl p-4 bg-purple-50/40">
                <label className="flex items-start gap-3 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={form.requireIdVerification}
                        onChange={e => onChange('requireIdVerification', e.target.checked)}
                        className="mt-1 h-4 w-4 rounded-sm border-gray-300 text-purple-600 focus:ring-purple-500"
                    />
                    <span>
                        <div className="text-sm font-medium text-gray-900">
                            {t('providerDashboard.requireIdTitle', 'Require ID at check-in')}
                        </div>
                        <div className="text-xs text-gray-600 mt-0.5">
                            {t('providerDashboard.requireIdHelp', 'Customer must present a matching ID when they arrive. Blocks bots and resale scams.')}
                        </div>
                    </span>
                </label>
                {form.requireIdVerification && (
                    <div className="mt-3 ml-7">
                        <FieldShell label={t('providerDashboard.acceptedIdsLabel', 'Accepted IDs')}>
                            <div className="flex flex-wrap gap-2">
                                {allIdTypes.map((idType: IdType) => {
                                    const selected = form.acceptedIdTypes.includes(idType);
                                    return (
                                        <button
                                            key={idType}
                                            type="button"
                                            aria-pressed={selected}
                                            onClick={() => onChange('acceptedIdTypes', toggleAcceptedIdType(form.acceptedIdTypes, idType))}
                                            className={chip(selected, 'purple')}
                                        >
                                            {ID_TYPE_LABELS[idType][lang]}
                                        </button>
                                    );
                                })}
                            </div>
                        </FieldShell>
                    </div>
                )}
            </div>
        </>
    );
}

// Re-exported so the caller can keep its notes textarea consistent with these
// fields without importing the primitive separately.
