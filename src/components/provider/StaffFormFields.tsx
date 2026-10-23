import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Select from '../ui/Select';
import { Field, FieldShell } from '../ui/Field';
import type { SelectOption } from '../ui/Select';

/*
 * The name / phone / role / desk block of a staff member, written once instead
 * of once per direction. Add and edit had drifted apart: the add copy carried
 * focus rings the edit copy did not, and the same role field was labelled
 * "Role title" in one and "Role title (optional)" in the other.
 *
 * What genuinely differs between the two — the password field when editing, the
 * service assignment when adding — stays with the caller.
 */

interface StaffFormValues {
    firstName: string;
    fatherName: string;
    grandfatherName: string;
    phone: string;
    roleTitle: string;
    deskNumber: string;
}

export default function StaffFormFields({
    form,
    onChange,
    onPhoneChange,
    phoneError,
    deskOptions,
    placeTitle,
}: {
    form: StaffFormValues;
    onChange: (key: string, value: string) => void;
    onPhoneChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    phoneError?: string;
    deskOptions: SelectOption[];
    /** The sector's word for a desk: "Room", "Chair", "Office" or "Window" */
    placeTitle: string;
}) {
    const { t } = useTranslation();
    // Fixed when the form opens, so clearing one does not make it vanish mid-edit
    const [hadGrandfather] = useState(() => Boolean(form.grandfatherName));
    const [hadRoleTitle] = useState(() => Boolean(form.roleTitle));

    return (
        <>
            <div className={`grid gap-4 ${hadGrandfather ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
                <Field
                    label={t('providerDashboard.firstName')}
                    value={form.firstName}
                    onChange={e => onChange('firstName', e.target.value)}
                    autoComplete="off"
                    required
                />
                <Field
                    label={t('providerDashboard.fatherName')}
                    value={form.fatherName}
                    onChange={e => onChange('fatherName', e.target.value)}
                    autoComplete="off"
                    required
                />
                {/* Not asked any more; kept visible where one was entered before */}
                {hadGrandfather && (
                    <Field
                        label={t('providerDashboard.grandfatherName')}
                        optional
                        value={form.grandfatherName}
                        onChange={e => onChange('grandfatherName', e.target.value)}
                        autoComplete="off"
                    />
                )}
            </div>
            <Field
                label={t('providerDashboard.phone')}
                type="tel"
                inputMode="tel"
                value={form.phone}
                onChange={onPhoneChange}
                error={phoneError}
                required
            />
            {hadRoleTitle && (
                <Field
                    label={t('providerDashboard.roleTitle')}
                    optional
                    value={form.roleTitle}
                    onChange={e => onChange('roleTitle', e.target.value)}
                />
            )}
            {/* No list when no service has more than one desk: there is no window to pick */}
            {deskOptions.length > 0 && (
                <FieldShell label={placeTitle} optional>
                    <Select
                        value={form.deskNumber}
                        onChange={val => onChange('deskNumber', val)}
                        options={deskOptions}
                    />
                </FieldShell>
            )}
        </>
    );
}
