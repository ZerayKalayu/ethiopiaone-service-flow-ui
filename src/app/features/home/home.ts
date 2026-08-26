import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { Logo } from '../../shared/components/logo/logo';

interface Feature {
  icon: string;
  title: string;
  description: string;
  route: string;
  cta: string;
}

@Component({
  selector: 'app-home-page',
  imports: [RouterLink, MatCardModule, MatIconModule, MatButtonModule, Logo],
  templateUrl: './home.html',
  styleUrls: ['./home.scss'],
})
export class HomePage {
  protected readonly features: Feature[] = [
    {
      icon: 'fact_check',
      title: 'Citizen Applications',
      description: 'Search, review and track every citizen application from a single workbench.',
      route: '/applications',
      cta: 'Open applications',
    },
    {
      icon: 'dashboard',
      title: 'Operational Dashboard',
      description: 'Monitor volumes and status distributions with a live overview of the pipeline.',
      route: '/dashboard',
      cta: 'View dashboard',
    },
    {
      icon: 'account_tree',
      title: 'Workflow Management',
      description: 'Advance applications through document verification, payment and issuance.',
      route: '/applications',
      cta: 'Explore workflow',
    },
    {
      icon: 'verified_user',
      title: 'Secure & Compliant',
      description: 'Role based access, API keys and an auditable history for every decision.',
      route: '/dashboard',
      cta: 'Learn more',
    },
  ];

  protected readonly steps: { icon: string; title: string; description: string }[] = [
    {
      icon: 'upload_file',
      title: 'Submit',
      description: 'Citizens submit a request through the citizen portal with supporting documents.',
    },
    {
      icon: 'fact_check',
      title: 'Verify',
      description: 'Officers validate the documents and payment before the review stage.',
    },
    {
      icon: 'supervisor_account',
      title: 'Decide',
      description: 'Supervisors approve or reject the application with a documented comment.',
    },
    {
      icon: 'verified',
      title: 'Issue',
      description: 'The final document is issued and the citizen is notified automatically.',
    },
  ];
}
