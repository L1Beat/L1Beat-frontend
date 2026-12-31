import { useState, useEffect, useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { ParamDef } from './endpointCatalog';
import { Switch } from '../branding/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../branding/ui/select';
import { getChains } from '../../api';
import { PLAYGROUND_API_BASE } from './constants';

interface SmartParamInputProps {
  param: ParamDef;
  value: string;
  onChange: (value: string) => void;
  hasError: boolean;
}

const PRIMARY_SUBNET = { value: '11111111111111111111111111111111LpoYY', label: 'Primary Network' };

// Radix Select treats empty string as "no value" / placeholder sentinel.
// We use the literal string "__any__" internally and convert it to "" on the way out,
// so the "— any —" option participates correctly in the controlled value system.
const ANY_VALUE = '__any__';

function toSelectValue(v: string): string {
  return v === '' ? ANY_VALUE : v;
}

function fromSelectValue(v: string): string {
  return v === ANY_VALUE ? '' : v;
}

interface DropdownSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  required: boolean;
  errorClass: string;
  placeholder?: string;
  id?: string;
}

function DropdownSelect({
  value,
  onChange,
  options,
  required,
  errorClass,
  placeholder,
  id,
}: DropdownSelectProps) {
  // A required select has no "Any" item, so an empty value shows the placeholder instead.
  const selectValue = required && value === '' ? '' : toSelectValue(value);

  return (
    <Select
      value={selectValue}
      onValueChange={(v) => onChange(fromSelectValue(v))}
    >
      <SelectTrigger
        id={id}
        className={[
          'group w-full rounded bg-muted border text-foreground text-sm',
          'h-auto px-3 py-2',
          'focus:outline-none focus-visible:ring-1 focus-visible:ring-foreground/30',
          'data-[placeholder]:text-muted-foreground',
          '[&>svg:last-child]:hidden',
          'transition-colors duration-150',
          errorClass,
        ].join(' ')}
      >
        <SelectValue placeholder={placeholder ?? 'Select…'} />
        {/* Custom chevron — rotates via data-[state=open] on the trigger (group) */}
        <ChevronDown
          className={[
            'size-4 text-muted-foreground shrink-0 ml-auto',
            'transition-transform duration-200',
            'group-data-[state=open]:rotate-180',
          ].join(' ')}
          aria-hidden="true"
        />
      </SelectTrigger>

      <SelectContent
        className={[
          'bg-card border border-border rounded shadow-lg',
          'z-50',
          // Fade + slide-down animation
          'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-1',
          'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-top-1',
          'duration-150',
        ].join(' ')}
        position="popper"
        sideOffset={4}
      >
        {!required && (
          <SelectItem
            value={ANY_VALUE}
            className={[
              'rounded-md text-sm text-muted-foreground cursor-pointer',
              'hover:bg-muted focus:bg-muted focus:text-foreground',
              'data-[state=checked]:bg-accent data-[state=checked]:text-foreground',
            ].join(' ')}
          >
            Any
          </SelectItem>
        )}
        {options.map((opt) => (
          <SelectItem
            key={opt.value}
            value={opt.value}
            className={[
              'rounded-md text-sm text-foreground cursor-pointer',
              'hover:bg-muted focus:bg-muted focus:text-foreground',
              'data-[state=checked]:bg-accent data-[state=checked]:text-foreground',
            ].join(' ')}
          >
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

interface SubnetIdInputProps {
  value: string;
  onChange: (value: string) => void;
  required: boolean;
  errorClass: string;
}

function SubnetIdInput({ value, onChange, required, errorClass }: SubnetIdInputProps) {
  const [options, setOptions] = useState<{ value: string; label: string }[]>([PRIMARY_SUBNET]);

  useEffect(() => {
    getChains()
      .then((chains) => {
        const seen = new Set<string>();
        seen.add(PRIMARY_SUBNET.value);
        const extras: { value: string; label: string }[] = [];
        for (const chain of chains) {
          if (chain.subnetId && !seen.has(chain.subnetId)) {
            seen.add(chain.subnetId);
            extras.push({ value: chain.subnetId, label: chain.chainName });
          }
        }
        if (extras.length > 0) {
          setOptions([PRIMARY_SUBNET, ...extras]);
        }
      })
      .catch(() => {/* keep defaults */});
  }, []);

  return (
    <DropdownSelect
      value={value}
      onChange={onChange}
      options={options}
      required={required}
      errorClass={errorClass}
    />
  );
}

// Active chains from the API itself, fetched once per page load and shared by every picker.
// Only a successful, non-empty list is kept; a failed load is retried by the next picker.
type ChainOption = { value: string; label: string };
let activeChains: Promise<ChainOption[]> | null = null;
function loadActiveChains(): Promise<ChainOption[] | null> {
  activeChains ??= fetch(`${PLAYGROUND_API_BASE}/api/v1/data/chains?active=true&limit=100`)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then((b: { data?: { chain_id: string; chain_name?: string }[] }) => {
      const list = (b?.data ?? [])
        .map((c) => ({ value: c.chain_id, label: c.chain_name || c.chain_id }))
        .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
      if (!list.length) throw new Error('no chains');
      return list;
    });
  return activeChains.catch(() => {
    activeChains = null;
    return null;
  });
}

function BlockchainIdInput({ value, onChange, required, errorClass, placeholder, id, inputClass }: {
  value: string;
  onChange: (v: string) => void;
  required: boolean;
  errorClass: string;
  placeholder?: string;
  id?: string;
  inputClass: string;
}) {
  // undefined while loading, null if the list couldn't be loaded.
  const [options, setOptions] = useState<ChainOption[] | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    loadActiveChains().then((o) => live && setOptions(o));
    return () => {
      live = false;
    };
  }, []);

  // Without the list, the ID can still be typed in.
  if (options === null) {
    return (
      <input
        id={id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value.trim())}
        placeholder="Chain list unavailable: paste a CB58 blockchain ID"
        className={inputClass}
      />
    );
  }

  const list = options ?? [];
  // A chain from a shared link that isn't active any more still shows as selected.
  const shown = value && !list.some((o) => o.value === value) ? [{ value, label: value }, ...list] : list;
  return (
    <DropdownSelect
      id={id}
      value={value}
      onChange={onChange}
      options={shown}
      required={required}
      errorClass={errorClass}
      placeholder={options ? placeholder : 'Loading chains…'}
    />
  );
}

function ChainIdInput() {
  return (
    <div
      title="More chains coming soon"
      className="w-full flex items-center justify-between px-3 py-2 rounded bg-muted border border-border text-sm cursor-default select-none"
    >
      <span className="text-foreground">Avalanche C-Chain</span>
      <span className="text-muted-foreground font-mono text-xs">43114</span>
    </div>
  );
}

export function SmartParamInput(props: SmartParamInputProps) {
  const { param, value, onChange, hasError } = props;
  const inputId = useId();

  const errorClass = hasError
    ? 'border-red-500 ring-1 ring-red-500'
    : 'border-border';

  const baseInputClass = `w-full px-3 py-2 rounded bg-muted border text-foreground text-sm focus:outline-none focus:ring-1 focus:ring-foreground/30 ${errorClass}`;

  const renderInput = () => {
    switch (param.type) {
      case 'chainId':
        return <ChainIdInput />;

      case 'enum': {
        const names = param.options ?? [];
        const opts = (value && !names.includes(value) ? [...names, value] : names).map((opt) => ({ value: opt, label: opt }));
        return (
          <DropdownSelect
            id={inputId}
            value={value}
            onChange={onChange}
            options={opts}
            required={param.required}
            errorClass={errorClass}
          />
        );
      }

      case 'blockchainId':
        return (
          <BlockchainIdInput
            id={inputId}
            value={value}
            onChange={onChange}
            required={param.required}
            errorClass={errorClass}
            placeholder={param.placeholder}
            inputClass={baseInputClass}
          />
        );

      case 'subnetId':
        return (
          <SubnetIdInput
            value={value}
            onChange={onChange}
            required={param.required}
            errorClass={errorClass}
          />
        );

      case 'boolean': {
        const isOn = value === 'true';
        return (
          <div className="flex items-center justify-between py-1">
            <span
              className={`num text-[11px] px-1.5 h-5 inline-flex items-center rounded ${
                isOn
                  ? 'bg-green-500/15 text-green-800 dark:text-up'
                  : 'bg-muted text-muted-foreground'
              }`}
            >
              {isOn ? 'on' : 'off'}
            </span>
            <Switch
              checked={isOn}
              onCheckedChange={(checked) => onChange(checked ? 'true' : '')}
              className={hasError ? 'ring-1 ring-red-500' : ''}
            />
          </div>
        );
      }

      case 'int': {
        const hasRange = param.min !== undefined || param.max !== undefined;
        const rangeHint = hasRange
          ? [
              param.min !== undefined ? `min ${param.min}` : '',
              param.max !== undefined ? `max ${param.max}` : '',
            ]
              .filter(Boolean)
              .join(', ')
          : '';
        return (
          <>
            <input
            id={inputId}
              type="text"
              inputMode="numeric"
              value={value}
              onChange={(e) => {
                const v = e.target.value;
                if (v === '' || /^-?\d*$/.test(v)) onChange(v);
              }}
              placeholder={param.placeholder ?? (param.default ?? '')}
              className={baseInputClass}
            />
            {hasRange && (
              <span className="text-xs text-muted-foreground">{rangeHint}</span>
            )}
          </>
        );
      }

      case 'date':
        return (
          <input
            id={inputId}
            type="date"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className={baseInputClass}
          />
        );

      case 'string':
      default:
        return (
          <input
            id={inputId}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={param.placeholder ?? ''}
            className={baseInputClass}
          />
        );
    }
  };

  return (
    <div className="space-y-1">
      <label htmlFor={inputId} className="flex items-center gap-1 text-xs font-medium text-foreground">
        <span className="font-mono text-muted-foreground">{param.name}</span>
        {param.required && (
          <span className="text-muted-foreground ml-0.5">*</span>
        )}
        {param.kind === 'path' && (
          <span className="text-xs px-1 py-0.5 rounded bg-muted text-muted-foreground ml-1">
            path
          </span>
        )}
      </label>
      {renderInput()}
      <p className="text-xs text-muted-foreground mt-1">{param.description}</p>
      {param.optionDescriptions?.[value] && (
        <p className="text-xs leading-snug text-foreground/80">{param.optionDescriptions[value]}</p>
      )}
      {param.optionNotes?.[value] && (
        <p className="text-xs leading-snug text-foreground border-l-2 border-foreground/60 pl-2">
          <span className="font-medium">Note: </span>
          {param.optionNotes[value]}
        </p>
      )}
    </div>
  );
}
