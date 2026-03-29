'use client';

import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { formatCurrency } from '@/lib/utils';

interface NavbarProps {
  user?: {
    full_name: string;
    balance: number;
  };
}

export default function Navbar({ user }: NavbarProps) {
  const router = useRouter();
  const pathname = usePathname();

  const handleLogout = () => {
    localStorage.removeItem('token');
    router.push('/auth/login');
  };

  const navLinks = [
    { href: '/dashboard', label: 'Dashboard' },
    { href: '/market', label: 'Market' },
    { href: '/portfolio', label: 'Portfolio' },
    { href: '/trades', label: 'Trades' },
  ];

  return (
    <nav className="bg-white dark:bg-gray-800 shadow-md">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/dashboard" className="flex items-center space-x-2">
            <div className="flex items-center space-x-1">
              <div className="w-2 h-8 bg-ethiopian-green"></div>
              <div className="w-2 h-8 bg-ethiopian-yellow"></div>
              <div className="w-2 h-8 bg-ethiopian-red"></div>
            </div>
            <span className="text-xl font-bold">ኢትዮ ትሬድ</span>
          </Link>

          {/* Navigation Links */}
          <div className="flex items-center space-x-6">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`hover:text-ethiopian-green transition-colors ${
                  pathname === link.href
                    ? 'text-ethiopian-green font-semibold'
                    : 'text-gray-600 dark:text-gray-300'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* User Info */}
          <div className="flex items-center space-x-4">
            {user && (
              <>
                <div className="text-right">
                  <p className="text-sm text-gray-600 dark:text-gray-400">Balance</p>
                  <p className="font-semibold text-ethiopian-green">
                    {formatCurrency(user.balance)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium">{user.full_name}</p>
                  <button
                    onClick={handleLogout}
                    className="text-xs text-gray-600 dark:text-gray-400 hover:text-ethiopian-red"
                  >
                    Logout
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
