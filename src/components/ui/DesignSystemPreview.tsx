import React, { useState } from 'react';
import {
  Button,
  Input,
  Select,
  Textarea,
  SearchInput,
  FormField,
  Modal,
  ConfirmationDialog,
  Card,
  MetricCard,
  PageHeader,
  StatusBadge,
  DataTable,
  Pagination,
  LoadingState,
  EmptyState,
  ErrorState,
} from './index';

export const DesignSystemPreview: React.FC = () => {
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  return (
    <div className="p-6 space-y-6 bg-[#F8FAFC] min-h-screen">
      <PageHeader
        title="Giriraj Design System Preview"
        subtitle="Developer-only component library harness"
        actions={<Button onClick={() => setModalOpen(true)}>Open Modal</Button>}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MetricCard label="Sample Metric" value="3,928" supportingText="Merged customers" />
        <MetricCard label="Loading Metric" value="—" loading />
        <Card title="Status Badges">
          <div className="flex flex-wrap gap-2">
            <StatusBadge status="COMPLETED" />
            <StatusBadge status="IN_CUTTING" />
            <StatusBadge status="PARTIAL" />
            <StatusBadge status="REWORK" />
            <StatusBadge status="DRAFT" />
            <StatusBadge status="CUSTOM_UNKNOWN" />
          </div>
        </Card>
      </div>

      <Card title="Buttons & Form Controls">
        <div className="flex flex-wrap gap-2 mb-4">
          <Button variant="primary">Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive" onClick={() => setConfirmOpen(true)}>Destructive</Button>
          <Button variant="primary" loading>Saving...</Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <FormField label="Customer Name" required>
            <Input placeholder="Enter name" />
          </FormField>
          <FormField label="Category" error="Please select a category">
            <Select hasError>
              <option value="">Select...</option>
              <option value="Blouse">Blouse</option>
            </Select>
          </FormField>
          <FormField label="Search">
            <SearchInput value={search} onChange={(e) => setSearch(e.target.value)} onClear={() => setSearch('')} />
          </FormField>
        </div>
        <div className="mt-3">
          <FormField label="Notes">
            <Textarea rows={2} placeholder="Tailoring instructions..." />
          </FormField>
        </div>
      </Card>

      <DataTable
        columns={[
          { key: 'id', header: 'ID', render: (r: any) => r.id },
          { key: 'name', header: 'Name', render: (r: any) => r.name },
          { key: 'status', header: 'Status', render: (r: any) => <StatusBadge status={r.status} /> },
        ]}
        data={[{ id: 'A001', name: 'Asha', status: 'COMPLETED' }]}
        getRowKey={(r) => r.id}
      />
      <Pagination page={page} totalPages={3} totalRecords={50} onPageChange={setPage} />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <LoadingState message="Loading orders..." />
        <EmptyState title="No orders found" description="Try adjusting your search filters." />
        <ErrorState message="Failed to load records" onRetry={() => {}} />
      </div>

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Sample Modal">
        <p className="text-sm text-[#475569]">Press Escape or click outside to close.</p>
      </Modal>
      <ConfirmationDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => setConfirmOpen(false)}
        title="Confirm Action"
        description="Are you sure you want to proceed?"
        destructive
      />
    </div>
  );
};
