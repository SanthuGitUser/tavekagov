import { lazy, type ReactNode } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { ConstituencySearchProvider } from "@/context/ConstituencySearchContext";

import { AppLayout, RootLayout } from "@/components/layout/AppLayout";
import { FreshnessLine } from "@/components/shared/FreshnessLine";
import { SourceLink } from "@/components/shared/SourceLink";
import { DashboardDateRangeProvider } from "@/context/DashboardDateRangeProvider";
import { GovernmentSearchProvider } from "@/context/GovernmentSearchContext";
import { DistrictSearchProvider } from "@/context/DistrictSearchContext";
import { DvacPressReleaseSearchProvider } from "@/context/DvacPressReleaseSearchContext";
import { GovPressReleaseSearchProvider } from "@/context/GovPressReleaseSearchContext";
import { GovPressReleaseViewProvider } from "@/context/GovPressReleaseViewContext";
import { MlaSearchProvider } from "@/context/MlaSearchContext";
import { GovtSchemesSearchProvider } from "@/context/GovtSchemesSearchProvider";
import { GovernmentOrdersSearchProvider } from "@/context/GovernmentOrdersSearchContext";
import { GovernmentOrdersViewProvider } from "@/context/GovernmentOrdersViewContext";
import { MagazineSearchProvider } from "@/context/MagazineSearchContext";
import { NewsSearchProvider } from "@/context/NewsSearchProvider";
import { PressReleaseSearchProvider } from "@/context/PressReleaseSearchContext";
import { PressReleaseViewProvider } from "@/context/PressReleaseViewContext";
import { TVKManifestoSearchProvider } from "@/context/TVKManifestoSearchContext";
import { TransfersPostingsSearchProvider } from "@/context/TransfersPostingsSearchContext";
import { HomePage } from "@/pages/HomePage";
import { NotFoundPage } from "@/pages/NotFoundPage";

const DashboardPage = lazy(() =>
  import("@/pages/DashboardPage").then((module) => ({ default: module.DashboardPage })),
);
const SearchPage = lazy(() =>
  import("@/pages/SearchPage").then((module) => ({ default: module.SearchPage })),
);
const AboutPage = lazy(() =>
  import("@/pages/AboutPage").then((module) => ({ default: module.AboutPage })),
);
const ConstituencyPage = lazy(() =>
  import("@/pages/ConstituencyPage").then((module) => ({ default: module.ConstituencyPage })),
);
const MlaProfilePage = lazy(() =>
  import("@/pages/MlaProfilePage").then((module) => ({ default: module.MlaProfilePage })),
);
const MinisterPage = lazy(() =>
  import("@/pages/MinisterPage").then((module) => ({ default: module.MinisterPage })),
);
const DistrictPage = lazy(() =>
  import("@/pages/DistrictPage").then((module) => ({ default: module.DistrictPage })),
);
const DataFreshnessPage = lazy(() =>
  import("@/pages/DataFreshnessPage").then((module) => ({ default: module.DataFreshnessPage })),
);
const NewsPage = lazy(() =>
  import("@/pages/NewsPage").then((module) => ({ default: module.NewsPage })),
);
const PressReleasesPage = lazy(() =>
  import("@/pages/PressReleasesPage").then((module) => ({ default: module.PressReleasesPage })),
);
const DvacPressReleasesPage = lazy(() =>
  import("@/pages/DvacPressReleasesPage").then((module) => ({
    default: module.DvacPressReleasesPage,
  })),
);
const FinanceNotificationsPage = lazy(() =>
  import("@/pages/FinanceNotificationsPage").then((module) => ({
    default: module.FinanceNotificationsPage,
  })),
);
const AllReleasesPage = lazy(() =>
  import("@/pages/AllReleasesPage").then((module) => ({ default: module.AllReleasesPage })),
);
const GovPressReleasesPage = lazy(() =>
  import("@/pages/GovPressReleasesPage").then((module) => ({ default: module.GovPressReleasesPage })),
);
const GovernmentOrdersPage = lazy(() =>
  import("@/pages/GovernmentOrdersPage").then((module) => ({ default: module.GovernmentOrdersPage })),
);
const TransfersPostingsPage = lazy(() =>
  import("@/pages/TransfersPostingsPage").then((module) => ({ default: module.TransfersPostingsPage })),
);
const MinistersPage = lazy(() =>
  import("@/pages/MinistersPage").then((module) => ({ default: module.MinistersPage })),
);
const DepartmentsPage = lazy(() =>
  import("@/pages/DepartmentsPage").then((module) => ({ default: module.DepartmentsPage })),
);
const DistrictsPage = lazy(() =>
  import("@/pages/DistrictsPage").then((module) => ({ default: module.DistrictsPage })),
);
const ConstituenciesPage = lazy(() =>
  import("@/pages/ConstituenciesPage").then((module) => ({ default: module.ConstituenciesPage })),
);
const MlaPage = lazy(() =>
  import("@/pages/MlaPage").then((module) => ({ default: module.MlaPage })),
);
const MagazinePage = lazy(() =>
  import("@/pages/MagazinePage").then((module) => ({ default: module.MagazinePage })),
);
const GovtSchemesPage = lazy(() =>
  import("@/pages/GovtSchemesPage").then((module) => ({ default: module.GovtSchemesPage })),
);
const TVKManifestoPage = lazy(() =>
  import("@/pages/TVKManifestoPage").then((module) => ({ default: module.TVKManifestoPage })),
);
const StatsPage = lazy(() => import("@/pages/StatsPage"));
const ElectionResultsPage = lazy(() =>
  import("@/pages/ElectionResultsPage").then((module) => ({ default: module.ElectionResultsPage })),
);

function LazyRoute({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col">{children}</div>;
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Routes>
        <Route element={<RootLayout />}>
        <Route
          path="/"
          element={<AppLayout hidePageHeader title="Home" />}
        >
          <Route index element={<HomePage />} />
        </Route>
        <Route
          path="/dashboard"
          element={
            <DashboardDateRangeProvider>
              <AppLayout
                fillViewport
                title="Dashboard"
                description={
                  <>
                    Overview of Tamil Nadu government open data from{" "}
                    <SourceLink href="https://www.tn.gov.in/">tn.gov.in</SourceLink>.
                  </>
                }
              />
            </DashboardDateRangeProvider>
          }
        >
          <Route index element={<DashboardPage />} />
        </Route>
        <Route
          path="/releases"
          element={
            <AppLayout
              fillViewport
              title="All Releases"
              description={
                <>
                  Press releases from{" "}
                  <SourceLink href="https://dipr.tn.gov.in/press-release1.html">dipr.tn.gov.in</SourceLink>{" "}
                  and photo releases from{" "}
                  <SourceLink href="https://www.tn.gov.in/press_release.php">tn.gov.in</SourceLink>, day by day.
                  <FreshnessLine source="dipr" showLabel className="mt-0.5" />
                  <FreshnessLine source="gov-press-images" showLabel />
                </>
              }
            />
          }
        >
          <Route
            index
            element={
              <LazyRoute>
                <AllReleasesPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route
          path="/press-releases"
          element={
            <PressReleaseSearchProvider>
              <PressReleaseViewProvider>
                <AppLayout
                  fillViewport
                  title="Press Releases"
                  description={
                    <>
                      DIPR press releases with department from{" "}
                      <SourceLink href="https://dipr.tn.gov.in/press-release1.html">
                        dipr.tn.gov.in
                      </SourceLink>
                      .
                      <FreshnessLine source="dipr" className="mt-0.5" />
                    </>
                  }
                />
              </PressReleaseViewProvider>
            </PressReleaseSearchProvider>
          }
        >
          <Route
            index
            element={
              <LazyRoute>
                <PressReleasesPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route
          path="/gov-press-releases"
          element={
            <GovPressReleaseSearchProvider>
              <GovPressReleaseViewProvider>
                <AppLayout
                  fillViewport
                  title="Photo Releases"
                  description={
                    <>
                      Tamil Nadu government press release images from{" "}
                      <SourceLink href="https://www.tn.gov.in/press_release.php">
                        tn.gov.in
                      </SourceLink>
                      .
                      <FreshnessLine source="gov-press-images" className="mt-0.5" />
                    </>
                  }
                />
              </GovPressReleaseViewProvider>
            </GovPressReleaseSearchProvider>
          }
        >
          <Route
            index
            element={
              <LazyRoute>
                <GovPressReleasesPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route
          path="/dvac-press-releases"
          element={
            <DvacPressReleaseSearchProvider>
              <AppLayout
                fillViewport
                title="DVAC Press Releases"
                description={
                  <>
                    Directorate of Vigilance and Anti-Corruption press releases from{" "}
                    <SourceLink href="https://www.dvac.tn.gov.in/Press_Release.html">
                      dvac.tn.gov.in
                    </SourceLink>
                    .
                    <FreshnessLine source="dvac" className="mt-0.5" />
                  </>
                }
              />
            </DvacPressReleaseSearchProvider>
          }
        >
          <Route
            index
            element={
              <LazyRoute>
                <DvacPressReleasesPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route
          path="/finance-notifications"
          element={
            <AppLayout
              fillViewport
              title="Finance Notifications"
              description={
                <>
                  Downloads from the Finance Department homepage notifications widget on{" "}
                  <SourceLink href="https://financedept.tn.gov.in/en/">
                    financedept.tn.gov.in
                  </SourceLink>
                  .
                </>
              }
            />
          }
        >
          <Route
            index
            element={
              <LazyRoute>
                <FinanceNotificationsPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route
          path="/government-orders"
          element={
            <GovernmentOrdersSearchProvider>
              <GovernmentOrdersViewProvider>
                <AppLayout
                  fillViewport
                  title="Government Orders"
                  description={
                    <>
                      Department G.O.s with searchable subjects and PDF links from{" "}
                      <SourceLink href="https://www.tn.gov.in/godept_list.php">
                        tn.gov.in
                      </SourceLink>
                      .
                    </>
                  }
                />
              </GovernmentOrdersViewProvider>
            </GovernmentOrdersSearchProvider>
          }
        >
          <Route
            index
            element={
              <LazyRoute>
                <GovernmentOrdersPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route
          path="/transfers-postings"
          element={
            <TransfersPostingsSearchProvider>
              <AppLayout
                fillViewport
                title="Transfers and Postings"
                description={
                  <>
                    IAS transfers and postings parsed from G.O. PDFs on{" "}
                    <SourceLink href="https://tnsectdemo.tn.gov.in/ias/transferandpostings.php">
                      tn.gov.in
                    </SourceLink>
                    .
                  </>
                }
              />
            </TransfersPostingsSearchProvider>
          }
        >
          <Route
            index
            element={
              <LazyRoute>
                <TransfersPostingsPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route path="/government" element={<Navigate to="/ministers" replace />} />
        <Route
          path="/ministers"
          element={
            <GovernmentSearchProvider>
              <AppLayout
                title="Ministers"
                description={
                  <>
                    Tamil Nadu council of ministers from{" "}
                    <SourceLink href="https://www.tn.gov.in/minister_list.php">
                      tn.gov.in
                    </SourceLink>
                    .
                  </>
                }
              />
            </GovernmentSearchProvider>
          }
        >
          <Route
            index
            element={
              <LazyRoute>
                <MinistersPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route
          path="/departments"
          element={
            <GovernmentSearchProvider>
              <AppLayout
                fillViewport
                title="Departments"
                description={
                  <>
                    Tamil Nadu government departments from{" "}
                    <SourceLink href="https://www.tn.gov.in/department_list.php">
                      tn.gov.in
                    </SourceLink>
                    .
                  </>
                }
              />
            </GovernmentSearchProvider>
          }
        >
          <Route
            index
            element={
              <LazyRoute>
                <DepartmentsPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route
          path="/districts"
          element={
            <DistrictSearchProvider>
              <AppLayout
                fillViewport
                title="Districts"
                description={
                  <>
                    Tamil Nadu district profiles from{" "}
                    <SourceLink href="https://www.tn.gov.in/district_list.php">
                      tn.gov.in
                    </SourceLink>
                    .
                    <FreshnessLine source="districts" className="mt-0.5" />
                  </>
                }
              />
            </DistrictSearchProvider>
          }
        >
          <Route
            index
            element={
              <LazyRoute>
                <DistrictsPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route path="/constituencies/:seat" element={<AppLayout hidePageHeader title="Constituency" />}>
          <Route
            index
            element={
              <LazyRoute>
                <ConstituencyPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route path="/mla/:seat" element={<AppLayout hidePageHeader title="MLA" />}>
          <Route
            index
            element={
              <LazyRoute>
                <MlaProfilePage />
              </LazyRoute>
            }
          />
        </Route>
        <Route path="/ministers/:minister" element={<AppLayout hidePageHeader title="Minister" />}>
          <Route
            index
            element={
              <LazyRoute>
                <MinisterPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route path="/districts/:slug" element={<AppLayout hidePageHeader title="District" />}>
          <Route
            index
            element={
              <LazyRoute>
                <DistrictPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route
          path="/constituencies"
          element={
            <ConstituencySearchProvider>
              <AppLayout
                fillViewport
                title="Constituencies"
                description={
                  <>
                    17th Tamil Nadu Legislative Assembly constituencies from{" "}
                    <SourceLink href="https://assembly.tn.gov.in/17thassembly_members.php">
                      assembly.tn.gov.in
                    </SourceLink>
                    .
                    <FreshnessLine source="constituencies" className="mt-0.5" />
                  </>
                }
              />
            </ConstituencySearchProvider>
          }
        >
          <Route
            index
            element={
              <LazyRoute>
                <ConstituenciesPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route
          path="/mla"
          element={
            <MlaSearchProvider>
              <AppLayout
                fillViewport
                title="MLA"
                description={
                  <>
                    Winners analyzed from{" "}
                    <SourceLink href="https://myneta.info/tamilnadu2026/index.php?action=summary&subAction=winner_analyzed&sort=candidate&page=">
                      myneta.info
                    </SourceLink>
                    .
                    <FreshnessLine source="mla" className="mt-0.5" />
                  </>
                }
              />
            </MlaSearchProvider>
          }
        >
          <Route
            index
            element={
              <LazyRoute>
                <MlaPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route
          path="/magazine"
          element={
            <MagazineSearchProvider>
              <AppLayout
                fillViewport
                title="Magazine"
                description={
                  <>
                    Tamil Arasu magazine issues from the{" "}
                    <SourceLink href="https://tamildigitallibrary.in/book-search-new?sub_cat_id=36&cat_id=21&sub_cat_name=%E0%AE%A4%E0%AE%AE%E0%AE%BF%E0%AE%B4%E0%AE%B0%E0%AE%9A%E0%AF%81">
                      Tamil Digital Library
                    </SourceLink>
                    . Click a tile to open the PDF in a new tab.
                  </>
                }
              />
            </MagazineSearchProvider>
          }
        >
          <Route
            index
            element={
              <LazyRoute>
                <MagazinePage />
              </LazyRoute>
            }
          />
        </Route>
        <Route
          path="/govt-schemes"
          element={
            <GovtSchemesSearchProvider>
              <AppLayout
                fillViewport
                title="Govt Schemes"
                description={
                  <>
                    Tamil Nadu state government schemes, housing, and scholarships from{" "}
                    <SourceLink href="https://schemesinindia.in/schemes/tamil-nadu">
                      Schemes in India
                    </SourceLink>
                    .
                  </>
                }
              />
            </GovtSchemesSearchProvider>
          }
        >
          <Route
            index
            element={
              <LazyRoute>
                <GovtSchemesPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route path="/stats" element={<AppLayout hidePageHeader title="Tamil Nadu in numbers" />}>
          <Route
            index
            element={
              <LazyRoute>
                <StatsPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route
          path="/election-results"
          element={
            <AppLayout fillViewport hidePageHeader title="Election Results" />
          }
        >
          <Route
            index
            element={
              <LazyRoute>
                <ElectionResultsPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route
          path="/tvk-manifesto"
          element={
            <TVKManifestoSearchProvider>
              <AppLayout
                fillViewport
                title="TVK Manifesto"
                description="Tamilaga Vetri Kazhagam election manifesto, grouped by category and section."
              />
            </TVKManifestoSearchProvider>
          }
        >
          <Route
            index
            element={
              <LazyRoute>
                <TVKManifestoPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route
          path="/news"
          element={
            <NewsSearchProvider>
              <AppLayout
                fillViewport
                title="Tamil Nadu News"
                description={
                  <>
                    Tamil Nadu news via{" "}
                    <SourceLink href="https://newsdata.io/">NewsData.io</SourceLink>.
                  </>
                }
              />
            </NewsSearchProvider>
          }
        >
          <Route
            index
            element={
              <LazyRoute>
                <NewsPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route
          path="/search"
          element={
            <AppLayout
              fillViewport
              title="Search"
              description="Full-text search across bundled datasets."
            />
          }
        >
          <Route index element={<SearchPage />} />
        </Route>
        <Route
          path="/data-freshness"
          element={
            <AppLayout
              title="Data freshness"
              description="When each source was last checked, how often it updates, and when it is checked next."
            />
          }
        >
          <Route
            index
            element={
              <LazyRoute>
                <DataFreshnessPage />
              </LazyRoute>
            }
          />
        </Route>
        <Route
          path="/about"
          element={
            <AppLayout
              fillViewport
              title="About"
              description={
                <>
                  Project information and data sources from{" "}
                  <SourceLink href="https://www.tn.gov.in/">tn.gov.in</SourceLink> and{" "}
                  <SourceLink href="https://dipr.tn.gov.in/">DIPR</SourceLink>.
                </>
              }
            />
          }
        >
          <Route index element={<AboutPage />} />
        </Route>
        <Route
          path="*"
          element={<AppLayout fillViewport title="Page not found" hidePageHeader />}
        >
          <Route index element={<NotFoundPage />} />
        </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
