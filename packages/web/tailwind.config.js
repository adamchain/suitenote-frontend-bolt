/** @type {import('tailwindcss').Config} */
export default {
    darkMode: ['class'],
    content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
  	extend: {
  		colors: {
  			primary: {
  				'50': '#e6f2fb',
  				'100': '#cce5f7',
  				'200': '#99cbef',
  				'300': '#66b1e7',
  				'400': '#3397df',
  				'500': '#0078d4',
  				'600': '#006cbe',
  				'700': '#005a9e',
  				'800': '#004578',
  				'900': '#003052',
  				'950': '#001a2c',
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			secondary: {
  				'50': '#F8F9FA',
  				'100': '#F0F3F4',
  				'200': '#E5E7EB',
  				'300': '#DADCE0',
  				'400': '#9CA3AF',
  				'500': '#6C7074',
  				'600': '#5F6367',
  				'700': '#3C4043',
  				'800': '#202124',
  				'900': '#111827',
  				'950': '#0F172A',
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			success: {
  				'50': '#E6F4EA',
  				'100': '#CEEAD6',
  				'200': '#A8DAB5',
  				'300': '#81C995',
  				'400': '#34A853',
  				'500': '#0F9D58',
  				'600': '#188038',
  				'700': '#137333',
  				'800': '#0D652D',
  				'900': '#0A5623'
  			},
  			warning: {
  				'50': '#FEF7E0',
  				'100': '#FEEFB3',
  				'200': '#FEE086',
  				'300': '#FDD663',
  				'400': '#F4B400',
  				'500': '#F9AB00',
  				'600': '#E37400',
  				'700': '#D56E0C',
  				'800': '#C25E00',
  				'900': '#A65700'
  			},
  			danger: {
  				'50': '#FCE8E6',
  				'100': '#F9D2CF',
  				'200': '#F5A6A0',
  				'300': '#EE7A73',
  				'400': '#EA4335',
  				'500': '#DB4437',
  				'600': '#C5221F',
  				'700': '#A50E0E',
  				'800': '#8C0000',
  				'900': '#730000'
  			},
  			google: {
  				blue: '#4285F4',
  				red: '#EA4335',
  				yellow: '#FBBC04',
  				green: '#34A853'
  			},
  			docs: {
  				green: '#20A464',
  				greenDark: '#149456',
  				greenLight: '#38AE74',
  				fold: '#207E55',
  				foldLight: '#8ED1B1'
  			},
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			border: 'hsl(var(--border))',
  			input: 'hsl(var(--input))',
  			ring: 'hsl(var(--ring))',
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			},
  			sidebar: {
  				DEFAULT: 'hsl(var(--sidebar-background))',
  				foreground: 'hsl(var(--sidebar-foreground))',
  				primary: 'hsl(var(--sidebar-primary))',
  				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
  				accent: 'hsl(var(--sidebar-accent))',
  				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
  				border: 'hsl(var(--sidebar-border))',
  				ring: 'hsl(var(--sidebar-ring))'
  			}
  		},
  		fontFamily: {
  			sans: [
  				'Roboto',
  				'Inter',
  				'Segoe UI"',
  				'system-ui',
  				'-apple-system',
  				'BlinkMacSystemFont',
  				'sans-serif'
  			],
  			display: [
  				'Product Sans"',
  				'Roboto',
  				'Inter',
  				'system-ui',
  				'sans-serif'
  			]
  		},
  		fontWeight: {
  			thin: '100',
  			extralight: '200',
  			light: '300',
  			normal: '400',
  			medium: '500',
  			semibold: '500',
  			bold: '700',
  			extrabold: '800',
  			black: '900'
  		},
  		fontSize: {
  			xs: [
  				'12px',
  				{
  					lineHeight: '16px'
  				}
  			],
  			sm: [
  				'13px',
  				{
  					lineHeight: '20px'
  				}
  			],
  			base: [
  				'14px',
  				{
  					lineHeight: '20px'
  				}
  			],
  			lg: [
  				'16px',
  				{
  					lineHeight: '24px'
  				}
  			],
  			xl: [
  				'18px',
  				{
  					lineHeight: '24px'
  				}
  			],
  			'2xl': [
  				'22px',
  				{
  					lineHeight: '28px'
  				}
  			],
  			'3xl': [
  				'24px',
  				{
  					lineHeight: '32px'
  				}
  			]
  		},
  		boxShadow: {
  			'elevation-0': 'none',
  			'elevation-1': '0 1px 2px rgba(0,0,0,0.03), 0 1px 3px rgba(0,0,0,0.05)',
  			'elevation-2': '0 1px 3px rgba(60,64,67,0.15)',
  			'elevation-3': '0 1px 2px rgba(0,0,0,0.06)',
  			'elevation-3-hover': '0 6px 18px rgba(0,0,0,0.08)',
  			/* Frame spec: drop-shadow(0px 2.18px 5.44px rgba(0,0,0,0.1)) */
  			card: '0 2.18px 5.44px rgba(0, 0, 0, 0.1)',
  			'card-hover': '0 6px 18px rgba(0,0,0,0.08)',
  			dropdown: '0 4px 16px rgba(0, 0, 0, 0.12)',
  			nav: '0 1px 2px rgba(0,0,0,0.03)',
  			modal: '0 24px 48px rgba(0, 0, 0, 0.16)',
  			subtle: '0 1px 2px rgba(0, 0, 0, 0.05)'
  		},
  		borderRadius: {
  			sm: 'calc(var(--radius) - 4px)',
  			DEFAULT: '6px',
  			md: 'calc(var(--radius) - 2px)',
  			lg: 'var(--radius)',
  			xl: '12px',
  			'2xl': '16px',
  			pill: '51px',
  			full: '9999px',
  			'nav-item': '0px 50px 50px 0px'
  		},
  		spacing: {
  			'7': '28px',
  			'18': '72px',
  			'22': '88px',
  			'4.5': '18px'
  		},
  		width: {
  			sidebar: '204px',
  			card: '240px'
  		},
  		height: {
  			topbar: '56px',
  			'nav-item': '36px'
  		},
  		keyframes: {
  			'accordion-down': {
  				from: {
  					height: '0'
  				},
  				to: {
  					height: 'var(--radix-accordion-content-height)'
  				}
  			},
  			'accordion-up': {
  				from: {
  					height: 'var(--radix-accordion-content-height)'
  				},
  				to: {
  					height: '0'
  				}
  			}
  		},
  		animation: {
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out'
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")],
};
