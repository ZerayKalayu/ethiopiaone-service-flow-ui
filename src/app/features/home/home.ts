import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Logo } from '../../shared/components/logo/logo';

interface NavLink {
  label: string;
  href: string;
}

interface PlatformItem {
  icon: string;
  title: string;
  description: string;
}

interface ServiceItem {
  icon: string;
  title: string;
  description: string;
}

interface LegalItem {
  icon: string;
  title: string;
  description: string;
}

interface FlowStep {
  label: string;
  sub: string;
  accent: 'blue' | 'gold';
}

@Component({
  selector: 'app-home-page',
  imports: [RouterLink, Logo],
  templateUrl: './home.html',
  styleUrls: ['./home.scss'],
})
export class HomePage {
  protected readonly navLinks: NavLink[] = [
    { label: 'Platform', href: '#platform' },
    { label: 'Government Services', href: '#services' },
    { label: 'Legal', href: '#legal' },
    { label: 'Contact', href: '#contact' },
  ];

  protected readonly flowSteps: FlowStep[] = [
    { label: 'Citizen', sub: 'Submits service request', accent: 'gold' },
    { label: 'Receptionist', sub: 'Receives & verifies', accent: 'blue' },
    { label: 'Reviewer', sub: 'Validates documents', accent: 'blue' },
    { label: 'Payment', sub: 'Confirms fees paid', accent: 'blue' },
    { label: 'Supervisor', sub: 'Final approval', accent: 'blue' },
    { label: 'Issued', sub: 'Delivered to citizen', accent: 'gold' },
  ];

  protected readonly platformItems: PlatformItem[] = [
    {
      icon: 'description',
      title: 'Citizen Applications',
      description:
        'A unified workbench to submit, search, review and track every citizen request from a single connected flow.',
    },
    {
      icon: 'account_tree',
      title: 'Workflow Orchestration',
      description:
        'Model each public service once and orchestrate verification, payment, review and issuance on the Camunda engine.',
    },
    {
      icon: 'dashboard',
      title: 'Live Operational Dashboard',
      description:
        'Monitor volumes and status distributions in real time with a transparent overview of the whole pipeline.',
    },
    {
      icon: 'task_alt',
      title: 'Task Management',
      description:
        'Role-based tasks route work to the right officer, with assignment, claim, complete and audit history.',
    },
    {
      icon: 'verified_user',
      title: 'Secure & Compliant',
      description:
        'JWT authentication, role-based access control, API keys and an auditable trail for every decision.',
    },
    {
      icon: 'mail',
      title: 'Automated Notifications',
      description:
        'Citizens and officers are notified by email at every milestone — received, verified, approved or rejected.',
    },
  ];

  protected readonly services: ServiceItem[] = [
    {
      icon: 'badge',
      title: 'Immigration',
      description: 'Passport application and issuance: new, renewal, lost, emergency and diplomat services.',
    },
    {
      icon: 'business',
      title: 'Business Registration',
      description: 'Sole proprietorship, corporation and partnership company registration with structured review.',
    },
    {
      icon: 'groups',
      title: 'Civil Registration',
      description: 'Birth and identity certificate registration for citizens across all regions.',
    },
    {
      icon: 'local_shipping',
      title: 'Transport & Logistics',
      description: 'Vehicle and operator licensing workflows for transport authorities.',
    },
    {
      icon: 'health_and_safety',
      title: 'Health Services',
      description: 'Health sector permit and certification service flows.',
    },
    {
      icon: 'more_horiz',
      title: 'More services coming',
      description: 'New public services are added through the service catalog without code changes.',
    },
  ];

  protected readonly legalItems: LegalItem[] = [
    {
      icon: 'privacy_tip',
      title: 'Privacy Policy',
      description: 'How we collect, use and protect citizen data in accordance with Ethiopian data protection law.',
    },
    {
      icon: 'gavel',
      title: 'Terms & Conditions',
      description: 'The terms governing access to and use of the EthiopiaOne ServiceFlow platform.',
    },
    {
      icon: 'accessibility',
      title: 'Accessibility Statement',
      description: 'Our commitment to making the platform usable by every citizen, including those with disabilities.',
    },
    {
      icon: 'auto_stories',
      title: 'Citizen Charter',
      description: "The service standards and response times citizens can expect from each government agency.",
    },
  ];
}
