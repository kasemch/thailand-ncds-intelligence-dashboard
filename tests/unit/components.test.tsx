import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { AppProvider } from '../../src/state/AppContext';
import ScenarioModule from '../../src/modules/ScenarioModule';
import DatasetModule from '../../src/modules/DatasetModule';
import CalculationModule from '../../src/modules/CalculationModule';
import ChangeLogModule from '../../src/modules/ChangeLogModule';
import { createDemoData } from '../../src/data/demo';

const renderWith = (ui: JSX.Element) => render(<AppProvider initial={createDemoData()}>{ui}</AppProvider>);

describe('Scenario Builder', () => {
  it('recalculates the equal-budget comparison when a parameter changes', () => {
    renderWith(<ScenarioModule />);
    const cell = screen.getByTestId('cpd-primarycare');
    expect(cell.textContent).toBe('106,250 บาท');
    const input = screen.getByTestId('primarycare-dalyPerAchiever');
    fireEvent.change(input, { target: { value: '0.1' } });
    fireEvent.blur(input);
    // DALY doubles (240 → 480), so cost per DALY halves
    expect(screen.getByTestId('cpd-primarycare').textContent).toBe('53,125 บาท');
  });
  it('rejects out-of-range input without dispatching', () => {
    renderWith(<ScenarioModule />);
    const input = screen.getByTestId('community-achievementRate');
    fireEvent.change(input, { target: { value: '1.5' } });
    fireEvent.blur(input);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('cpa-community').textContent).toBe(`${(29_999_600 / 10_499.85).toLocaleString('th-TH', { maximumFractionDigits: 0 })} บาท`);
  });
});

describe('Dataset module', () => {
  it('manual entry validates and adds a record', () => {
    renderWith(<DatasetModule />);
    const before = screen.getByTestId('dq-missing').textContent;
    const form = screen.getByTestId('manual-entry');
    fireEvent.change(within(form).getByTestId('manual-year'), { target: { value: '1900' } });
    fireEvent.click(within(form).getByTestId('manual-submit'));
    expect(within(form).getByRole('alert').textContent).toMatch(/year/);
    fireEvent.change(within(form).getByTestId('manual-year'), { target: { value: '2022' } });
    fireEvent.change(within(form).getByTestId('manual-value'), { target: { value: '12.3' } });
    fireEvent.click(within(form).getByTestId('manual-submit'));
    expect(within(form).queryByRole('alert')).toBeNull();
    // A 2022 value extends the indicator's year range → other countries' 2022 cells now count as missing
    expect(screen.getByTestId('dq-missing').textContent).not.toBe(before);
  });
  it('removes duplicates on request', () => {
    renderWith(<DatasetModule />);
    expect(screen.getByTestId('dq-duplicates').textContent).toContain('1');
    fireEvent.click(screen.getByTestId('remove-duplicates'));
    expect(screen.getByTestId('dq-duplicates').textContent).toContain('0');
  });
});

describe('Calculation table & change log', () => {
  it('renders transparent formulas and ICER rows', () => {
    renderWith(<CalculationModule />);
    expect(screen.getAllByText('n_afford = ⌊(B − F) / c⌋').length).toBe(2); // legend + step table
    expect(screen.getByTestId('icer-status-quo')).toBeInTheDocument();
    expect(screen.getByTestId('icer-primarycare').textContent).toContain('106,250');
  });
  it('shows an empty-snapshot hint and the audit trail', () => {
    renderWith(<ChangeLogModule />);
    expect(screen.getByTestId('snapshots-card').textContent).toContain('ยังไม่มีสแนปช็อต');
    expect(screen.getByTestId('audit-table').textContent).toContain('Loaded synthetic demonstration dataset');
  });
});
