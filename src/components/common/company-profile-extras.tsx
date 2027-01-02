import { useContext } from "react";
import { CompanyProfileExtras } from "./company-menu-extra";

export function CompanyClientLine() {
  const extras = useContext(CompanyProfileExtras);
  return extras?.clientLabel ? (
    <div className="control-profile-client-line" title={extras.clientLabel}>
      {extras.clientLabel}
    </div>
  ) : null;
}
