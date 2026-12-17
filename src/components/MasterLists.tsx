import React, { useState } from 'react';
import { 
  Landmark, 
  Users, 
  Truck, 
  UserCheck, 
  Plus, 
  Search, 
  Edit3, 
  Trash2, 
  Building, 
  Phone, 
  CreditCard,
  Mail,
  MapPin,
  FileText,
  DollarSign
} from 'lucide-react';
import { BankBranch, Customer, Vendor, Employee, AccountHead, CompanyProfile } from '../types';
import { formatBDT } from '../utils/formatters';

interface MasterListsProps {
  company: CompanyProfile;
  accounts: AccountHead[];
  bankBranches: BankBranch[];
  customers: Customer[];
  vendors: Vendor[];
  employees: Employee[];
  onSaveBanks: (banks: BankBranch[]) => void;
  onSaveCustomers: (custs: Customer[]) => void;
  onSaveVendors: (vends: Vendor[]) => void;
  onSaveEmployees: (emps: Employee[]) => void;
  initialTab?: 'customer_list' | 'vendor_list' | 'employee_list' | 'bank_list';
}

export const MasterLists: React.FC<MasterListsProps> = ({
  company,
  accounts,
  bankBranches = [],
  customers,
  vendors,
  employees,
  onSaveBanks,
  onSaveCustomers,
  onSaveVendors,
  onSaveEmployees,
  initialTab = 'customer_list',
}) => {
  const [activeTab, setActiveTab] = useState<'customer_list' | 'vendor_list' | 'employee_list'>(
    initialTab === 'bank_list' ? 'customer_list' : initialTab
  );
  const [searchTerm, setSearchTerm] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [editingVendor, setEditingVendor] = useState<Vendor | null>(null);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [deletingItem, setDeletingItem] = useState<{
    type: 'customer' | 'vendor' | 'employee' | 'bank';
    id: string;
    name: string;
  } | null>(null);

  const handleConfirmDelete = () => {
    if (!deletingItem) return;
    if (deletingItem.type === 'customer') {
      onSaveCustomers(customers.filter((cust) => cust.id !== deletingItem.id));
    } else if (deletingItem.type === 'vendor') {
      onSaveVendors(vendors.filter((vend) => vend.id !== deletingItem.id));
    } else if (deletingItem.type === 'employee') {
      onSaveEmployees(employees.filter((emp) => emp.id !== deletingItem.id));
    }
    setDeletingItem(null);
  };

  // Customer Form State
  const [custName, setCustName] = useState('');
  const [custCompany, setCustCompany] = useState('');
  const [custBin, setCustBin] = useState('');
  const [custTin, setCustTin] = useState('');
  const [custContactPerson, setCustContactPerson] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custEmail, setCustEmail] = useState('');
  const [custAddress, setCustAddress] = useState('');
  const [custDistrict, setCustDistrict] = useState('Dhaka');
  const [custCreditLimit, setCustCreditLimit] = useState(500000);
  const [custCreditDays, setCustCreditDays] = useState(30);
  const [custOpeningBal, setCustOpeningBal] = useState(0);

  // Vendor Form State
  const [vendName, setVendName] = useState('');
  const [vendTradeLic, setVendTradeLic] = useState('');
  const [vendBin, setVendBin] = useState('');
  const [vendTin, setVendTin] = useState('');
  const [vendContact, setVendContact] = useState('');
  const [vendPhone, setVendPhone] = useState('');
  const [vendEmail, setVendEmail] = useState('');
  const [vendAddress, setVendAddress] = useState('');
  const [beftnBank, setBeftnBank] = useState('');
  const [beftnBranch, setBeftnBranch] = useState('');
  const [beftnAcc, setBeftnAcc] = useState('');
  const [beftnRouting, setBeftnRouting] = useState('');
  const [vendCreditDays, setVendCreditDays] = useState(30);
  const [vendOpeningBal, setVendOpeningBal] = useState(0);

  // Employee Form State
  const [empId, setEmpId] = useState('');
  const [empName, setEmpName] = useState('');
  const [empDesignation, setEmpDesignation] = useState('');
  const [empDept, setEmpDept] = useState('Accounts & Finance');
  const [empPhone, setEmpPhone] = useState('');
  const [empEmail, setEmpEmail] = useState('');
  const [empNid, setEmpNid] = useState('');
  const [empJoining, setEmpJoining] = useState(new Date().toISOString().split('T')[0]);
  const [empSalaryAcc, setEmpSalaryAcc] = useState('');
  const [empBankMfs, setEmpBankMfs] = useState('');
  const [basicSalary, setBasicSalary] = useState(30000);
  const [empStatus, setEmpStatus] = useState<'active' | 'resigned' | 'on_leave'>('active');

  const bangladeshBanks = [
    'Dutch-Bangla Bank PLC',
    'BRAC Bank PLC',
    'Sonali Bank PLC',
    'City Bank PLC',
    'Eastern Bank PLC',
    'Islami Bank Bangladesh PLC',
    'Pubali Bank PLC',
    'Mutual Trust Bank PLC',
    'Southeast Bank PLC',
    'Standard Chartered Bangladesh',
    'Prime Bank PLC',
    'United Commercial Bank PLC',
    'Dhaka Bank PLC',
    'Trust Bank Limited',
    'Bank Asia PLC'
  ];

  const bangladeshDistricts = [
    'Dhaka', 'Chattogram', 'Gazipur', 'Narayanganj', 'Sylhet', 'Rajshahi',
    'Khulna', 'Barishal', 'Rangpur', 'Mymensingh', 'Comilla', 'Bogura',
    'Cox\'s Bazar', 'Jessore', 'Dinajpur', 'Tangail', 'Feni', 'Brahmanbaria'
  ];

  const closeModal = () => {
    setShowAddModal(false);
    setEditingCustomer(null);
    setEditingVendor(null);
    setEditingEmployee(null);
  };

  const handleOpenAdd = () => {
    setEditingCustomer(null);
    setEditingVendor(null);
    setEditingEmployee(null);

    if (activeTab === 'customer_list') {
      setCustName('');
      setCustCompany('');
      setCustBin('');
      setCustTin('');
      setCustContactPerson('');
      setCustPhone('');
      setCustEmail('');
      setCustAddress('');
      setCustDistrict('Dhaka');
      setCustCreditLimit(500000);
      setCustCreditDays(30);
      setCustOpeningBal(0);
    } else if (activeTab === 'vendor_list') {
      setVendName('');
      setVendTradeLic('');
      setVendBin('');
      setVendTin('');
      setVendContact('');
      setVendPhone('');
      setVendEmail('');
      setVendAddress('');
      setBeftnBank('');
      setBeftnBranch('');
      setBeftnAcc('');
      setBeftnRouting('');
      setVendCreditDays(30);
      setVendOpeningBal(0);
    } else if (activeTab === 'employee_list') {
      setEmpId(`PCT-${String(employees.length + 101)}`);
      setEmpName('');
      setEmpDesignation('');
      setEmpDept('Accounts & Finance');
      setEmpPhone('');
      setEmpEmail('');
      setEmpNid('');
      setEmpJoining(new Date().toISOString().split('T')[0]);
      setEmpSalaryAcc('');
      setEmpBankMfs('');
      setBasicSalary(30000);
      setEmpStatus('active');
    }
    setShowAddModal(true);
  };

  const handleOpenEditCustomer = (c: Customer) => {
    setEditingVendor(null);
    setEditingEmployee(null);
    setEditingCustomer(c);
    setCustName(c.name);
    setCustCompany(c.companyName || '');
    setCustBin(c.binNumber || '');
    setCustTin(c.tinNumber || '');
    setCustContactPerson(c.contactPerson || '');
    setCustPhone(c.phone || '');
    setCustEmail(c.email || '');
    setCustAddress(c.address || '');
    setCustDistrict(c.district || 'Dhaka');
    setCustCreditLimit(c.creditLimit ?? 0);
    setCustCreditDays(c.creditDays ?? 30);
    setCustOpeningBal(c.openingBalance ?? 0);
    setShowAddModal(true);
  };

  const handleOpenEditVendor = (v: Vendor) => {
    setEditingCustomer(null);
    setEditingEmployee(null);
    setEditingVendor(v);
    setVendName(v.name);
    setVendTradeLic(v.tradeLicenseNo || '');
    setVendBin(v.binNumber || '');
    setVendTin(v.tinNumber || '');
    setVendContact(v.contactPerson || '');
    setVendPhone(v.phone || '');
    setVendEmail(v.email || '');
    setVendAddress(v.address || '');
    setBeftnBank(v.beftnBankName || '');
    setBeftnBranch(v.beftnBranch || '');
    setBeftnAcc(v.beftnAccountNo || '');
    setBeftnRouting(v.beftnRoutingNo || '');
    setVendCreditDays(v.creditDays ?? 30);
    setVendOpeningBal(v.openingBalance ?? 0);
    setShowAddModal(true);
  };

  const handleOpenEditEmployee = (em: Employee) => {
    setEditingCustomer(null);
    setEditingVendor(null);
    setEditingEmployee(em);
    setEmpId(em.empId);
    setEmpName(em.name);
    setEmpDesignation(em.designation);
    setEmpDept(em.department);
    setEmpPhone(em.phone);
    setEmpEmail(em.email || '');
    setEmpNid(em.nidNumber || '');
    setEmpJoining(em.joiningDate || new Date().toISOString().split('T')[0]);
    setEmpSalaryAcc(em.salaryAccountNo || '');
    setEmpBankMfs(em.bankOrMfsName || '');
    setBasicSalary(em.basicSalary ?? 0);
    setEmpStatus(em.status || 'active');
    setShowAddModal(true);
  };

  const handleSaveCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingCustomer) {
      const updatedCust: Customer = {
        ...editingCustomer,
        name: custName,
        companyName: custCompany || custName,
        binNumber: custBin,
        tinNumber: custTin,
        contactPerson: custContactPerson,
        phone: custPhone,
        email: custEmail,
        address: custAddress,
        district: custDistrict,
        creditLimit: Number(custCreditLimit) || 0,
        creditDays: Math.max(0, Number(custCreditDays) || 0),
        openingBalance: Number(custOpeningBal) || 0,
      };
      onSaveCustomers(customers.map((c) => (c.id === editingCustomer.id ? updatedCust : c)));
    } else {
      const newCust: Customer = {
        id: `cust-${Date.now()}`,
        code: `CUST-${String(customers.length + 1).padStart(3, '0')}`,
        name: custName,
        companyName: custCompany || custName,
        binNumber: custBin,
        tinNumber: custTin,
        contactPerson: custContactPerson,
        phone: custPhone,
        email: custEmail,
        address: custAddress,
        district: custDistrict,
        creditLimit: Number(custCreditLimit) || 0,
        creditDays: Math.max(0, Number(custCreditDays) || 0),
        openingBalance: Number(custOpeningBal) || 0,
        linkedAccountId: 'acc-1130',
      };
      onSaveCustomers([...customers, newCust]);
    }
    closeModal();
  };

  const handleSaveVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingVendor) {
      const updatedVend: Vendor = {
        ...editingVendor,
        name: vendName,
        tradeLicenseNo: vendTradeLic,
        binNumber: vendBin,
        tinNumber: vendTin,
        contactPerson: vendContact,
        phone: vendPhone,
        email: vendEmail,
        address: vendAddress,
        beftnBankName: beftnBank,
        beftnBranch,
        beftnAccountNo: beftnAcc,
        beftnRoutingNo: beftnRouting,
        creditDays: Math.max(0, Number(vendCreditDays) || 0),
        openingBalance: Number(vendOpeningBal) || 0,
      };
      onSaveVendors(vendors.map((v) => (v.id === editingVendor.id ? updatedVend : v)));
    } else {
      const newVend: Vendor = {
        id: `vend-${Date.now()}`,
        code: `VEND-${String(vendors.length + 1).padStart(3, '0')}`,
        name: vendName,
        tradeLicenseNo: vendTradeLic,
        binNumber: vendBin,
        tinNumber: vendTin,
        contactPerson: vendContact,
        phone: vendPhone,
        email: vendEmail,
        address: vendAddress,
        beftnBankName: beftnBank,
        beftnBranch,
        beftnAccountNo: beftnAcc,
        beftnRoutingNo: beftnRouting,
        creditDays: Math.max(0, Number(vendCreditDays) || 0),
        openingBalance: Number(vendOpeningBal) || 0,
        linkedAccountId: 'acc-2110',
      };
      onSaveVendors([...vendors, newVend]);
    }
    closeModal();
  };

  const handleSaveEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    const basic = Number(basicSalary) || 0;
    const houseRent = Math.round(basic * 0.5); // Standard BD 50%
    const medical = Math.round(basic * 0.1); // Standard BD 10%
    const conveyance = editingEmployee?.conveyanceAllowance ?? 3000;
    const gross = basic + houseRent + medical + conveyance;

    if (editingEmployee) {
      const updatedEmp: Employee = {
        ...editingEmployee,
        empId,
        name: empName,
        designation: empDesignation,
        department: empDept,
        phone: empPhone,
        email: empEmail,
        nidNumber: empNid,
        joiningDate: empJoining,
        salaryAccountNo: empSalaryAcc,
        bankOrMfsName: empBankMfs,
        basicSalary: basic,
        houseRent,
        medicalAllowance: medical,
        conveyanceAllowance: conveyance,
        grossSalary: gross,
        status: empStatus,
      };
      onSaveEmployees(employees.map((em) => (em.id === editingEmployee.id ? updatedEmp : em)));
    } else {
      const newEmp: Employee = {
        id: `emp-${Date.now()}`,
        empId,
        name: empName,
        designation: empDesignation,
        department: empDept,
        phone: empPhone,
        email: empEmail,
        nidNumber: empNid,
        joiningDate: empJoining,
        salaryAccountNo: empSalaryAcc,
        bankOrMfsName: empBankMfs,
        basicSalary: basic,
        houseRent,
        medicalAllowance: medical,
        conveyanceAllowance: conveyance,
        grossSalary: gross,
        status: empStatus,
      };
      onSaveEmployees([...employees, newEmp]);
    }
    closeModal();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center">
            {activeTab === 'customer_list' && <Users className="w-5 h-5 text-emerald-600 mr-2" />}
            {activeTab === 'vendor_list' && <Truck className="w-5 h-5 text-emerald-600 mr-2" />}
            {activeTab === 'employee_list' && <UserCheck className="w-5 h-5 text-emerald-600 mr-2" />}
            Entity Master Directory (মাস্টার ডাটাবেজ)
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Customer credit directories, vendor payment profiles, and employee salary records.
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition active:scale-95 shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>
            {activeTab === 'customer_list' && 'Add Customer'}
            {activeTab === 'vendor_list' && 'Add Vendor'}
            {activeTab === 'employee_list' && 'Add Employee'}
          </span>
        </button>
      </div>

      {/* Navigation Tabs and Search */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'customer_list', label: `Customers (${customers.length})`, icon: Users },
            { id: 'vendor_list', label: `Vendors (${vendors.length})`, icon: Truck },
            { id: 'employee_list', label: `Employees (${employees.length})`, icon: UserCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id as any);
                  setSearchTerm('');
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center space-x-1.5 transition cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-64 lg:w-72 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search records..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-slate-50/50 focus:bg-white transition"
          />
        </div>
      </div>

      {/* 2. CUSTOMER LIST VIEW */}
      {activeTab === 'customer_list' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Customer Name</th>
                  <th className="py-3 px-4">BIN / TIN</th>
                  <th className="py-3 px-4">District &amp; Phone</th>
                  <th className="py-3 px-4 text-right">Credit Limit</th>
                  <th className="py-3 px-4 text-center">Credit Days</th>
                  <th className="py-3 px-4 text-right">Opening Due</th>
                  <th className="py-3 px-4 text-center w-24">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers
                  .filter(
                    (c) =>
                      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      c.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      (c.binNumber && c.binNumber.includes(searchTerm)) ||
                      c.phone.includes(searchTerm)
                  )
                  .map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-800">{c.code}</td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{c.name}</div>
                        <div className="text-[11px] text-slate-500">{c.companyName}</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px]">
                        <div>BIN: <span className="text-slate-800 font-semibold">{c.binNumber || 'N/A'}</span></div>
                        <div>TIN: <span className="text-slate-500">{c.tinNumber || 'N/A'}</span></div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-700">{c.district}</div>
                        <div className="text-[11px] text-slate-500">{c.phone}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-medium text-slate-700">
                        {formatBDT(c.creditLimit, { system: company.numberingSystem, symbol: company.currencySymbol })}
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono font-semibold text-slate-700">
                        {c.creditDays !== undefined ? `${c.creditDays} Days` : '-'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-rose-700">
                        {formatBDT(c.openingBalance, { system: company.numberingSystem, symbol: company.currencySymbol })}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center space-x-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditCustomer(c)}
                            className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-md transition"
                            title="Edit Customer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingItem({ type: 'customer', id: c.id, name: c.name })}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition"
                            title="Remove Customer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. VENDOR LIST VIEW */}
      {activeTab === 'vendor_list' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Vendor Name</th>
                  <th className="py-3 px-4">Contact &amp; Phone</th>
                  <th className="py-3 px-4">BEFTN Bank Details</th>
                  <th className="py-3 px-4">BIN / Trade Lic</th>
                  <th className="py-3 px-4 text-center">Credit Days</th>
                  <th className="py-3 px-4 text-right">Opening Payable</th>
                  <th className="py-3 px-4 text-center w-24">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vendors
                  .filter(
                    (v) =>
                      v.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      v.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      (v.binNumber && v.binNumber.includes(searchTerm))
                  )
                  .map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-800">{v.code}</td>
                      <td className="py-3.5 px-4 font-bold text-slate-900">{v.name}</td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800">{v.contactPerson}</div>
                        <div className="text-[11px] text-slate-500">{v.phone}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800">{v.beftnBankName || 'N/A'}</div>
                        <div className="text-[10px] font-mono text-slate-500">
                          {v.beftnAccountNo ? `A/C: ${v.beftnAccountNo}` : ''} {v.beftnRoutingNo ? `(R: ${v.beftnRoutingNo})` : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-600">
                        <div>BIN: {v.binNumber || 'N/A'}</div>
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono font-semibold text-slate-700">
                        {v.creditDays !== undefined ? `${v.creditDays} Days` : '-'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-rose-700">
                        {formatBDT(v.openingBalance, { system: company.numberingSystem, symbol: company.currencySymbol })}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center space-x-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditVendor(v)}
                            className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-md transition"
                            title="Edit Vendor"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingItem({ type: 'vendor', id: v.id, name: v.name })}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition"
                            title="Remove Vendor"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. EMPLOYEE LIST VIEW */}
      {activeTab === 'employee_list' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                  <th className="py-3 px-4">Emp ID</th>
                  <th className="py-3 px-4">Full Name</th>
                  <th className="py-3 px-4">Designation &amp; Dept</th>
                  <th className="py-3 px-4">Salary Channel / Account</th>
                  <th className="py-3 px-4 text-right">Basic</th>
                  <th className="py-3 px-4 text-right">Gross Salary ৳</th>
                  <th className="py-3 px-4 text-center w-24">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees
                  .filter(
                    (em) =>
                      em.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      em.empId.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      em.designation.toLowerCase().includes(searchTerm.toLowerCase())
                  )
                  .map((em) => (
                    <tr key={em.id} className="hover:bg-slate-50/70 transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-800">{em.empId}</td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900">{em.name}</div>
                        <div className="text-[11px] text-slate-500">{em.phone}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-800">{em.designation}</div>
                        <div className="text-[11px] text-slate-500">{em.department}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800">{em.bankOrMfsName}</div>
                        <div className="font-mono text-[10px] text-slate-500">{em.salaryAccountNo}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-slate-700">
                        {formatBDT(em.basicSalary, { system: company.numberingSystem, symbol: company.currencySymbol })}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-950 text-sm">
                        {formatBDT(em.grossSalary, { system: company.numberingSystem, symbol: company.currencySymbol })}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center space-x-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEditEmployee(em)}
                            className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-md transition"
                            title="Edit Employee"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingItem({ type: 'employee', id: em.id, name: em.name })}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition"
                            title="Remove Employee"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full p-6 border border-slate-200 my-auto max-h-[92vh] overflow-y-auto">
            {/* Modal for Customer */}
            {activeTab === 'customer_list' && (
              <form onSubmit={handleSaveCustomer} className="space-y-4">
                <h3 className="text-base font-bold text-slate-900 flex items-center">
                  <Users className="w-5 h-5 text-emerald-600 mr-2" />
                  {editingCustomer ? `Edit Customer (${editingCustomer.code})` : 'Add Customer Entry (গ্রাহক নিবন্ধন)'}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Customer / Trade Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Apex Retails BD"
                      value={custName}
                      onChange={(e) => setCustName(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Company Legal Title</label>
                    <input
                      type="text"
                      placeholder="e.g. Apex Retails Limited"
                      value={custCompany}
                      onChange={(e) => setCustCompany(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Customer BIN (NBR VAT)</label>
                    <input
                      type="text"
                      placeholder="e.g. 003847291-0101"
                      value={custBin}
                      onChange={(e) => setCustBin(e.target.value)}
                      className="w-full text-xs font-mono border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">e-TIN Number</label>
                    <input
                      type="text"
                      placeholder="12-digit TIN"
                      value={custTin}
                      onChange={(e) => setCustTin(e.target.value)}
                      className="w-full text-xs font-mono border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Person</label>
                    <input
                      type="text"
                      placeholder="e.g. Mr. Kamrul Hasan"
                      value={custContactPerson}
                      onChange={(e) => setCustContactPerson(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                    <input
                      type="email"
                      placeholder="billing@company.com"
                      value={custEmail}
                      onChange={(e) => setCustEmail(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
                    <input
                      type="text"
                      required
                      placeholder="+880 1711..."
                      value={custPhone}
                      onChange={(e) => setCustPhone(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">District</label>
                    <select
                      value={custDistrict}
                      onChange={(e) => setCustDistrict(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    >
                      {bangladeshDistricts.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Office / Delivery Address</label>
                  <input
                    type="text"
                    value={custAddress}
                    onChange={(e) => setCustAddress(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Credit Limit ৳</label>
                    <input
                      type="number"
                      min={0}
                      value={custCreditLimit}
                      onChange={(e) => setCustCreditLimit(parseFloat(e.target.value) || 0)}
                      className="w-full text-xs font-mono font-bold border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Credit Days</label>
                    <input
                      type="number"
                      min={0}
                      placeholder="e.g. 30"
                      value={custCreditDays}
                      onChange={(e) => setCustCreditDays(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      className="w-full text-xs font-mono font-bold border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Opening Due Balance ৳</label>
                    <input
                      type="number"
                      value={custOpeningBal}
                      onChange={(e) => setCustOpeningBal(parseFloat(e.target.value) || 0)}
                      className="w-full text-xs font-mono font-bold border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-500 transition"
                  >
                    {editingCustomer ? 'Update Customer' : 'Save Customer'}
                  </button>
                </div>
              </form>
            )}

            {/* Modal for Vendor */}
            {activeTab === 'vendor_list' && (
              <form onSubmit={handleSaveVendor} className="space-y-4">
                <h3 className="text-base font-bold text-slate-900 flex items-center">
                  <Truck className="w-5 h-5 text-emerald-600 mr-2" />
                  {editingVendor ? `Edit Vendor (${editingVendor.code})` : 'Add Vendor / Supplier (সরবরাহকারী)'}
                </h3>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Vendor Enterprise Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Meghna Paper & Board Mills"
                    value={vendName}
                    onChange={(e) => setVendName(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Person</label>
                    <input
                      type="text"
                      placeholder="e.g. Md. Shahidul Islam"
                      value={vendContact}
                      onChange={(e) => setVendContact(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                    <input
                      type="text"
                      required
                      placeholder="+880 1819..."
                      value={vendPhone}
                      onChange={(e) => setVendPhone(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                    <input
                      type="email"
                      placeholder="accounts@vendor.com"
                      value={vendEmail}
                      onChange={(e) => setVendEmail(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
                    <input
                      type="text"
                      placeholder="Factory / Office Address"
                      value={vendAddress}
                      onChange={(e) => setVendAddress(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Vendor BIN</label>
                    <input
                      type="text"
                      placeholder="001283746-0101"
                      value={vendBin}
                      onChange={(e) => setVendBin(e.target.value)}
                      className="w-full text-xs font-mono border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">e-TIN Number</label>
                    <input
                      type="text"
                      placeholder="12-digit TIN"
                      value={vendTin}
                      onChange={(e) => setVendTin(e.target.value)}
                      className="w-full text-xs font-mono border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Trade License #</label>
                    <input
                      type="text"
                      placeholder="TRAD/DCC/1102"
                      value={vendTradeLic}
                      onChange={(e) => setVendTradeLic(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Credit Days</label>
                    <input
                      type="number"
                      min={0}
                      placeholder="e.g. 30"
                      value={vendCreditDays}
                      onChange={(e) => setVendCreditDays(Math.max(0, parseInt(e.target.value, 10) || 0))}
                      className="w-full text-xs font-mono font-bold border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Opening Payable Balance ৳</label>
                    <input
                      type="number"
                      value={vendOpeningBal}
                      onChange={(e) => setVendOpeningBal(parseFloat(e.target.value) || 0)}
                      className="w-full text-xs font-mono font-bold border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* BEFTN Payment Bank Details */}
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <div className="text-[11px] font-bold text-slate-700 uppercase">BEFTN Bank Details for Disbursal</div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Bank Name (e.g. DBBL)"
                      value={beftnBank}
                      onChange={(e) => setBeftnBank(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded p-1.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Branch Name"
                      value={beftnBranch}
                      onChange={(e) => setBeftnBranch(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded p-1.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Account Number"
                      value={beftnAcc}
                      onChange={(e) => setBeftnAcc(e.target.value)}
                      className="w-full text-xs font-mono border border-slate-300 rounded p-1.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Routing Number (9-digit)"
                      value={beftnRouting}
                      onChange={(e) => setBeftnRouting(e.target.value)}
                      className="w-full text-xs font-mono border border-slate-300 rounded p-1.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-500 transition"
                  >
                    {editingVendor ? 'Update Vendor' : 'Save Vendor'}
                  </button>
                </div>
              </form>
            )}

            {/* Modal for Employee */}
            {activeTab === 'employee_list' && (
              <form onSubmit={handleSaveEmployee} className="space-y-4">
                <h3 className="text-base font-bold text-slate-900 flex items-center">
                  <UserCheck className="w-5 h-5 text-emerald-600 mr-2" />
                  {editingEmployee ? `Edit Employee (${editingEmployee.empId})` : 'Employee Entry & Payroll Setup (কর্মকর্তা এন্ট্রি)'}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Employee ID</label>
                    <input
                      type="text"
                      required
                      value={empId}
                      onChange={(e) => setEmpId(e.target.value)}
                      className="w-full text-xs font-mono font-bold border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Employee Full Name</label>
                    <input
                      type="text"
                      required
                      value={empName}
                      onChange={(e) => setEmpName(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Designation</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Senior Accountant"
                      value={empDesignation}
                      onChange={(e) => setEmpDesignation(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                    <select
                      value={empDept}
                      onChange={(e) => setEmpDept(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    >
                      <option value="Accounts & Finance">Accounts &amp; Finance</option>
                      <option value="Sales & Marketing">Sales &amp; Marketing</option>
                      <option value="Operations & Supply Chain">Operations &amp; Supply Chain</option>
                      <option value="Administration & HR">Administration &amp; HR</option>
                      <option value="Information Technology">Information Technology</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile / MFS Number</label>
                    <input
                      type="text"
                      required
                      placeholder="+880 1..."
                      value={empPhone}
                      onChange={(e) => setEmpPhone(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                    <input
                      type="email"
                      placeholder="name@company.com"
                      value={empEmail}
                      onChange={(e) => setEmpEmail(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">National ID (NID)</label>
                    <input
                      type="text"
                      placeholder="10 or 17 digit NID"
                      value={empNid}
                      onChange={(e) => setEmpNid(e.target.value)}
                      className="w-full text-xs font-mono border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Joining Date</label>
                    <input
                      type="date"
                      value={empJoining}
                      onChange={(e) => setEmpJoining(e.target.value)}
                      className="w-full text-xs font-mono border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                    <select
                      value={empStatus}
                      onChange={(e) => setEmpStatus(e.target.value as 'active' | 'resigned' | 'on_leave')}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    >
                      <option value="active">Active</option>
                      <option value="on_leave">On Leave</option>
                      <option value="resigned">Resigned</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Salary Disbursal Channel</label>
                    <input
                      type="text"
                      placeholder="e.g. Dutch-Bangla Bank PLC, bKash, Cash"
                      value={empBankMfs}
                      onChange={(e) => setEmpBankMfs(e.target.value)}
                      className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Account Number</label>
                    <input
                      type="text"
                      value={empSalaryAcc}
                      onChange={(e) => setEmpSalaryAcc(e.target.value)}
                      className="w-full text-xs font-mono border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Basic Salary ৳ (House Rent: 50%, Medical: 10% calculated automatically)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={basicSalary}
                    onChange={(e) => setBasicSalary(parseFloat(e.target.value) || 0)}
                    className="w-full text-xs font-mono font-bold border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                  <div className="mt-1 text-[11px] text-slate-500 font-mono">
                    Estimated Gross: ৳ {(basicSalary + basicSalary * 0.5 + basicSalary * 0.1 + (editingEmployee?.conveyanceAllowance ?? 3000)).toLocaleString()}
                  </div>
                </div>

                <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-500 transition"
                  >
                    {editingEmployee ? 'Update Employee' : 'Save Employee'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* In-UI Delete Confirmation Modal */}
      {deletingItem && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200">
            <h3 className="text-base font-bold text-rose-700 mb-2 flex items-center">
              <Trash2 className="w-5 h-5 mr-2 text-rose-600" />
              Remove {deletingItem.type === 'bank' ? 'Bank Account' : deletingItem.type === 'customer' ? 'Customer' : deletingItem.type === 'vendor' ? 'Vendor' : 'Employee'}
            </h3>
            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              Are you sure you want to remove <strong className="text-slate-900">{deletingItem.name}</strong> from the master records?
            </p>
            <div className="flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => setDeletingItem(null)}
                className="px-3.5 py-1.5 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-3.5 py-1.5 bg-rose-600 text-white rounded-lg text-xs font-bold hover:bg-rose-500 transition shadow-xs flex items-center space-x-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Confirm Remove</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
