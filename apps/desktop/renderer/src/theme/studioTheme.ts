import { createTheme } from '@mui/material/styles';

const surface = {
  low: '#181c22',
  mid: '#1c2026',
  high: '#262a31',
  top: '#31353c',
  glass: 'rgb(38 42 49 / 70%)',
  border: 'rgb(132 148 149 / 16%)',
  primaryGlow: 'rgb(0 242 255 / 18%)'
};

export const studioTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#7ed8aa',
      contrastText: '#07110c'
    },
    secondary: {
      main: '#9bb6ff'
    },
    background: {
      default: '#090b0f',
      paper: '#11151c'
    },
    text: {
      primary: '#f3f7f4',
      secondary: '#a8b3ad'
    },
    error: {
      main: '#ff7a90'
    },
    warning: {
      main: '#ffd166'
    },
    success: {
      main: '#7ed8aa'
    }
  },
  shape: {
    borderRadius: 14
  },
  typography: {
    fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    h1: { fontWeight: 900, letterSpacing: '-0.06em', lineHeight: 0.96 },
    h2: { fontWeight: 850 },
    h3: { fontWeight: 850 },
    button: { fontWeight: 800, textTransform: 'none' }
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        html: { scrollBehavior: 'smooth' },
        body: {
          margin: 0,
          background:
            'radial-gradient(circle at 68% 10%, rgb(0 242 255 / 13%), transparent 30rem), radial-gradient(circle at 18% 72%, rgb(126 216 170 / 8%), transparent 32rem), #0a0e14'
        },
        '#root': { minHeight: '100vh' },
        '*': { boxSizing: 'border-box' },
        'button, textarea, input, select': { font: 'inherit' },
        'button:focus-visible, a:focus-visible, textarea:focus-visible, input:focus-visible, select:focus-visible': {
          outline: '2px solid #00f2ff',
          outlineOffset: 2
        },
        video: { width: '100%', borderRadius: 10, background: '#0a0e14' }
      }
    },
    MuiButton: {
      defaultProps: {
        disableElevation: true
      },
      styleOverrides: {
        root: {
          borderRadius: 999,
          letterSpacing: '0.01em',
          minHeight: 38,
          whiteSpace: 'nowrap'
        }
      }
    },
    MuiCard: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          border: `1px solid ${surface.border}`,
          boxShadow: '0 24px 64px rgb(0 0 0 / 20%)'
        }
      }
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none'
        }
      }
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          backgroundImage: 'none',
          border: '1px solid rgba(255,255,255,0.12)',
          maxHeight: 'min(720px, calc(100vh - 48px))'
        }
      }
    },
    MuiDialogContent: {
      styleOverrides: {
        root: {
          overflowY: 'auto'
        }
      }
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 900,
          letterSpacing: '0.05em',
          textTransform: 'uppercase'
        }
      }
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: {
          height: 8,
          borderRadius: 999,
          backgroundColor: surface.high
        }
      }
    },
    MuiTextField: {
      defaultProps: {
        variant: 'outlined'
      }
    },
    MuiTabs: {
      styleOverrides: {
        root: {
          minHeight: 44
        }
      }
    },
    MuiTab: {
      styleOverrides: {
        root: {
          minHeight: 44,
          fontWeight: 850,
          textTransform: 'none'
        }
      }
    }
  }
});

export const studioSurfaces = surface;
